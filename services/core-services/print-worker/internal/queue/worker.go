package queue

import (
	"context"
	"errors"
	"slices"
	"sync"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// How long one question to a print queue may take. Sending a picture gets more time.
const (
	askTimeout  = 5 * time.Second
	sendTimeout = time.Minute
)

// worker looks after one printer: it asks how the printer is, follows the sheet the printer holds,
// and gives it the next one. A printer holds one sheet at a time, so a job that has not started can
// always go to the other printer.
type worker struct {
	q     *Queue
	cfg   PrinterConfig
	index int
	wake  chan struct{}

	mu        sync.Mutex
	info      ipp.PrinterInfo
	reasons   []Reason
	offline   bool
	busy      bool
	trouble   Reason
	lastGiven time.Time

	// Only the worker's own goroutine uses these.
	reachedAt  time.Time
	clockSheet int64
	clock      time.Time
	blocked    bool
	lastError  string
}

func newWorker(q *Queue, index int) *worker {
	return &worker{
		q: q, cfg: q.cfg.Printers[index], index: index, wake: make(chan struct{}, 1),
		offline: true, reasons: []Reason{PrinterOffline}, trouble: PrinterOffline,
	}
}

func (w *worker) wakeUp() {
	select {
	case w.wake <- struct{}{}:
	default:
	}
}

func (w *worker) run(ctx context.Context) {
	tick := time.NewTicker(w.q.cfg.Poll)
	defer tick.Stop()
	for {
		err := w.step(ctx)
		if ctx.Err() != nil {
			return
		}
		// The same error every second would fill the log.
		text := ""
		if err != nil {
			text = err.Error()
		}
		if text != w.lastError && err != nil {
			w.q.log.Error("printer worker cannot go on", "printer", w.cfg.ID, "err", err)
		}
		w.lastError = text
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		case <-w.wake:
		}
	}
}

func (w *worker) step(ctx context.Context) error {
	if err := w.q.guard.check(ctx); err != nil {
		return err
	}
	reached := w.poll(ctx)
	s, err := w.q.active(ctx, w.cfg.ID)
	if err != nil {
		return err
	}
	if s != nil && reached {
		var next *sheet
		if next, err = w.follow(ctx, s); err != nil {
			return err
		}
		if next != nil {
			return w.give(ctx, next)
		}
		if s, err = w.q.active(ctx, w.cfg.ID); err != nil {
			return err
		}
	}
	w.setBusy(s != nil)
	if s != nil {
		// Not only after a good answer: a sheet at a printer nobody can reach is late too.
		return w.judge(ctx, s)
	}
	w.rest()
	if reached && w.myTurn() {
		if s, err = w.q.claim(ctx, w.cfg.ID); err != nil || s == nil {
			return err
		}
		w.gotJob()
		return w.give(ctx, s)
	}
	return nil
}

// poll asks the print queue how the printer is. False means no answer.
func (w *worker) poll(ctx context.Context) bool {
	asked, cancel := context.WithTimeout(ctx, askTimeout)
	defer cancel()
	info, err := w.cfg.Client.Printer(asked)
	if ctx.Err() != nil {
		return false
	}
	w.mu.Lock()
	before := w.offline
	if err == nil {
		w.reachedAt = time.Now()
		w.info, w.offline, w.reasons = info, false, printerReasons(info)
		if !info.Accepting && len(w.reasons) == 0 {
			w.reasons = []Reason{Unknown}
		}
	} else if time.Since(w.reachedAt) > w.q.cfg.OfflineAfter {
		w.offline, w.reasons = true, []Reason{PrinterOffline}
	}
	offline := w.offline
	w.mu.Unlock()
	if offline != before {
		if offline {
			w.q.log.Error("the print queue does not answer", "printer", w.cfg.ID, "err", err)
		} else {
			w.q.log.Info("the print queue answers", "printer", w.cfg.ID)
		}
	}
	w.q.publishPrinters(ctx)
	return err == nil
}

// give sends one sheet to the print queue in two steps, so there is no moment where a crash leaves
// it unknown whether the queue has the picture: CUPS gives a job number first, the number is saved,
// and only then the picture goes. Whatever fails here is looked at again in follow.
func (w *worker) give(ctx context.Context, s *sheet) error {
	w.setBusy(true)
	log := w.q.log.With("job", s.JobID, "sheet", s.Number, "printer", w.cfg.ID)
	asked, cancel := context.WithTimeout(ctx, askTimeout)
	id, err := w.cfg.Client.CreateJob(asked, s.name(), w.cfg.Options)
	cancel()
	if refused(err) {
		log.Error("the print queue refused the job", "err", err)
		_, err = w.q.settle(ctx, s, sheetHeld, textRefused, false)
		return err
	}
	if err != nil {
		return err
	}
	if goOn, err := w.q.created(ctx, s, id); err != nil || !goOn {
		return err
	}
	s.IPPJob = &id
	file, err := w.q.pictures.Open(stringOf(s.Picture))
	if err != nil {
		log.Error("the picture is gone", "err", err)
		w.cancelQuietly(ctx, id)
		_, err = w.q.settle(ctx, s, sheetHeld, textPictureMissing, false)
		return err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return err
	}
	asked, cancel = context.WithTimeout(ctx, sendTimeout)
	defer cancel()
	err = w.cfg.Client.SendDocument(asked, id, "image/png", file, info.Size())
	if refused(err) {
		log.Error("the print queue refused the picture", "err", err)
		w.cancelQuietly(ctx, id)
		_, err = w.q.settle(ctx, s, sheetHeld, textRefused, false)
		return err
	}
	if err != nil {
		return err
	}
	log.Info("sheet sent", "of", s.Copies, "ippJob", id)
	return w.q.delivered(ctx, s)
}

func stringOf(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func refused(err error) bool {
	var status *ipp.StatusError
	return errors.As(err, &status)
}

func (w *worker) cancelQuietly(ctx context.Context, id int) {
	if err := w.cancel(ctx, id); err != nil {
		w.q.log.Warn("cannot cancel a job in the print queue", "printer", w.cfg.ID, "ippJob", id, "err", err)
	}
}

func (w *worker) cancel(ctx context.Context, id int) error {
	asked, cancel := context.WithTimeout(ctx, askTimeout)
	defer cancel()
	return w.cfg.Client.CancelJob(asked, id)
}

// lookup finds the job of this sheet in the print queue. known is false when the queue answers but
// has never heard of it: CUPS forgets a job it accepted when the power goes within half a minute,
// and then uses the same number again. That is why the name must match, not only the number.
func (w *worker) lookup(ctx context.Context, s *sheet) (job ipp.JobInfo, known bool, err error) {
	asked, cancel := context.WithTimeout(ctx, askTimeout)
	defer cancel()
	if s.IPPJob != nil {
		job, err = w.cfg.Client.Job(asked, *s.IPPJob)
		if err == nil && job.Name == s.name() {
			return job, true, nil
		}
		if err != nil && !ipp.IsStatus(err, ipp.StatusNotFound) {
			return job, false, err
		}
	}
	return w.cfg.Client.FindJob(asked, s.name())
}

// follow asks the print queue about the sheet and ends the try when its fate is known. The rule: a
// sheet is sent again by itself only when it is certain that the queue never got the picture.
func (w *worker) follow(ctx context.Context, s *sheet) (next *sheet, err error) {
	job, known, err := w.lookup(ctx, s)
	if err != nil {
		return nil, err
	}
	ended := known && job.State >= ipp.JobCanceled
	empty := known && job.Documents == 0
	end := func(to sheetState) (*sheet, error) {
		w.mu.Lock()
		goOn := len(w.reasons) == 0
		w.mu.Unlock()
		return w.q.settle(ctx, s, to, textMaybePrinted(s.Number, s.Copies), goOn)
	}
	switch {
	case known && job.State == ipp.JobCompleted:
		return end(sheetDone)

	case s.State == sheetCancelling:
		if !known || ended {
			return end(sheetCancelled)
		}
		return nil, w.cancel(ctx, job.ID)

	case s.State == sheetCreating:
		// The picture was never sent. An empty job that is still in the queue is only in the way.
		if known && !ended {
			w.cancelQuietly(ctx, job.ID)
		}
		return end(sheetLost)

	case !known:
		return end(sheetHeld)

	case ended && empty:
		return end(sheetLost)

	case ended:
		w.q.log.Warn("the print queue gave up a sheet", "job", s.JobID, "sheet", s.Number, "printer", w.cfg.ID,
			"state", job.State, "reasons", job.Reasons, "message", job.Message)
		return end(sheetHeld)

	case s.State == sheetSending && empty:
		// The picture did not arrive, or is still on its way. Sending it to the same job again could
		// print two sheets, so this job is cancelled first: a cancelled job never prints, even if
		// the picture arrives late. The next step sees it ended and empty, and starts a new one.
		return nil, w.cancel(ctx, job.ID)

	case job.State == ipp.JobPending && w.paused(),
		s.Started != nil && job.Started != 0 && job.Started != *s.Started:
		// CUPS put the job back in line and will start the sheet from the beginning when somebody
		// resumes the queue, or it already did so, for example after a power cut. A first copy may
		// have come out, so CUPS must not go on by itself.
		if err := w.cancel(ctx, job.ID); err != nil {
			return nil, err
		}
		return end(sheetHeld)
	}
	if s.Started == nil && job.Started != 0 {
		if err := w.q.started(ctx, s, job.Started); err != nil {
			return nil, err
		}
	}
	if s.State == sheetSending {
		return nil, w.q.delivered(ctx, s)
	}
	return nil, nil
}

func (w *worker) paused() bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.info.State == ipp.PrinterStopped && slices.Contains(w.info.Reasons, "paused")
}

// judge decides whether staff must look at the sheet this printer holds. The clock for "too slow"
// starts again when the printer gets going after a problem.
func (w *worker) judge(ctx context.Context, s *sheet) error {
	if w.clockSheet != s.ID {
		w.clockSheet, w.clock, w.blocked = s.ID, s.CreatedAt, false
	}
	w.mu.Lock()
	var reason Reason
	if len(w.reasons) > 0 {
		reason = w.reasons[0]
		w.blocked = true
	} else {
		if w.blocked {
			w.blocked, w.clock = false, time.Now()
		}
		if time.Since(w.clock) > w.q.cfg.SlowLimit {
			reason = TooSlow
			if connecting(w.info) {
				reason = PrinterOffline
			}
		}
	}
	w.trouble = reason
	w.mu.Unlock()
	return w.q.report(ctx, s, reason)
}

// rest is judge for a printer without a sheet.
func (w *worker) rest() {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.trouble = ""
	if len(w.reasons) > 0 {
		w.trouble = w.reasons[0]
	}
}

func (w *worker) setBusy(busy bool) {
	w.mu.Lock()
	changed := w.busy != busy
	w.busy = busy
	w.mu.Unlock()
	if changed {
		w.q.publishPrinters(context.Background())
	}
}

func (w *worker) gotJob() {
	w.mu.Lock()
	w.busy, w.lastGiven = true, time.Now()
	w.mu.Unlock()
	// Somebody else's turn now.
	w.q.wakeAll()
}

// myTurn makes printers take turns: a printer leaves the job to another free one that has waited longer.
func (w *worker) myTurn() bool {
	ready, mine := w.turn()
	if !ready {
		return false
	}
	for _, o := range w.q.workers {
		if o == w {
			continue
		}
		if ready, theirs := o.turn(); ready && (theirs.Before(mine) || theirs.Equal(mine) && o.index < w.index) {
			o.wakeUp()
			return false
		}
	}
	return true
}

func (w *worker) turn() (ready bool, lastGiven time.Time) {
	w.mu.Lock()
	defer w.mu.Unlock()
	return !w.busy && w.trouble == "", w.lastGiven
}

func (w *worker) troubled() Reason {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.trouble
}

func (w *worker) status() PrinterStatus {
	w.mu.Lock()
	defer w.mu.Unlock()
	s := PrinterStatus{
		ID: w.cfg.ID, Name: w.cfg.Name, State: "idle", Reasons: append([]Reason{}, w.reasons...),
		TrayCapacity: w.cfg.TrayCapacity, Inks: inks(w.info.Markers),
	}
	switch {
	case slices.Contains(w.reasons, PrinterOffline):
		s.State = "offline"
	case len(w.reasons) > 0:
		s.State = "stopped"
	case w.busy || w.info.State == ipp.PrinterProcessing:
		s.State = "printing"
	}
	return s
}
