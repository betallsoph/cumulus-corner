package queue

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

func TestEachCopyIsOneSheet(t *testing.T) {
	w := newWorld(t, 1)
	job := w.submit(3)
	if job.State != StateWaiting || job.StartedAt != nil || job.PrinterID != nil {
		t.Errorf("a new job: got %+v", job)
	}
	job = w.waitState(job.ID, StateDone)
	if n := w.sheetsOf(job.ID); n != 3 {
		t.Errorf("got %d sheets, want 3", n)
	}
	if s := w.status(0); s.SheetsLeft != 17 || s.PaperLow || s.WaitingJobs != 0 {
		t.Errorf("printer: got %+v", s)
	}
	if job.StartedAt == nil || job.FinishedAt == nil || *job.PrinterID != "a" || job.Reason != nil {
		t.Errorf("a finished job: got %+v", job)
	}
	names := map[string]bool{}
	for _, s := range w.printer[0].Sheets() {
		names[s.JobName] = true
	}
	if len(names) != 3 {
		t.Errorf("each sheet must be a job of its own, got %v", names)
	}
}

func TestSameIDNeverPrintsAgain(t *testing.T) {
	w := newWorld(t, 2)
	picture := sheetPicture(t, 100)
	s := Submission{ID: newUUID(), DeviceID: "booth-a", BoothNumber: 1, Kind: KindPackage, Copies: 2}
	var wg sync.WaitGroup
	var mu sync.Mutex
	created := 0
	for range 8 {
		wg.Go(func() {
			job, isNew, err := w.q.Submit(w.ctx, s, bytes.NewReader(picture))
			mu.Lock()
			defer mu.Unlock()
			if err != nil || job.ID != s.ID {
				t.Errorf("got %+v, %v", job, err)
			}
			if isNew {
				created++
			}
		})
	}
	wg.Wait()
	if created != 1 {
		t.Errorf("created %d jobs, want 1", created)
	}
	w.waitState(s.ID, StateDone)
	if _, isNew, err := w.q.Submit(w.ctx, s, bytes.NewReader(picture)); isNew || err != nil {
		t.Errorf("sending a finished job again: created %v, %v", isNew, err)
	}

	other := s
	other.Copies = 3
	_, _, err := w.q.Submit(w.ctx, other, bytes.NewReader(picture))
	wantError(t, err, "job_conflict")
	_, _, err = w.q.Submit(w.ctx, s, bytes.NewReader(sheetPicture(t, 200)))
	wantError(t, err, "job_conflict")
	other = s
	other.BoothNumber = 2
	_, _, err = w.q.Submit(w.ctx, other, bytes.NewReader(picture))
	wantError(t, err, "job_conflict")
	w.stays("sent again, printed again", func() bool { return w.sheetsOf(s.ID) == 2 })
	if n := w.pictureFiles(); n != 1 {
		t.Errorf("%d files for one job", n)
	}
}

func TestBadPicture(t *testing.T) {
	w := newWorld(t, 1)
	whole := sheetPicture(t, 100)
	for name, picture := range map[string][]byte{
		"empty": nil, "text": []byte("hello"), "cut short": whole[:len(whole)-30], "damaged": bytes.Replace(whole, []byte("IDAT"), []byte("IDAX"), 1),
	} {
		_, _, err := w.q.Submit(w.ctx, Submission{ID: newUUID(), BoothNumber: 1, Kind: KindPackage, Copies: 1}, bytes.NewReader(picture))
		t.Log(name)
		wantError(t, err, "invalid_request")
	}
	if n := w.pictureFiles(); n != 0 {
		t.Errorf("%d files left behind", n)
	}
}

// The line to the print queue breaks at the three places where it matters.
func TestLineCutWhileSending(t *testing.T) {
	for _, drop := range []fakeprinter.Drop{fakeprinter.DropAfterCreate, fakeprinter.DropBeforeSend, fakeprinter.DropAfterSend} {
		t.Run(string(drop), func(t *testing.T) {
			w := newWorld(t, 1)
			w.printer[0].DropNext(drop)
			job := w.submit(2)
			w.waitState(job.ID, StateDone)
			w.stays("too many sheets", func() bool { return w.sheetsOf(job.ID) == 2 })
		})
	}
}

// The program stops at every point of one sheet and starts again on the same database.
func TestRestartWhilePrinting(t *testing.T) {
	w := newWorld(t, 1)
	job := w.submit(6)
	for i := 1; i < 6; i++ {
		eventually(t, "a sheet must come out", func() bool { return w.sheetsOf(job.ID) >= i })
		time.Sleep(time.Duration(i) * sheetTime / 6)
		w.stop()
		w.start()
	}
	w.waitState(job.ID, StateDone)
	w.stays("too many sheets", func() bool { return w.sheetsOf(job.ID) == 6 })
	if s := w.status(0); s.SheetsLeft != 14 {
		t.Errorf("%d sheets left, want 14", s.SheetsLeft)
	}
}

func TestForgottenSheetGoesToStaff(t *testing.T) {
	w := newWorld(t, 1)
	job := w.submitAndHold(2)
	w.printer[0].SetFault(fakeprinter.Jam)
	w.waitStuck(job.ID, PaperJam)
	// CUPS lost its memory: it does not know the job, and gives its number to somebody else.
	w.printer[0].Forget()
	stranger, err := w.cfg.Printers[0].Client.CreateJob(w.ctx, "somebody else", nil)
	if err != nil || stranger != 1 {
		t.Fatalf("got job %d, %v", stranger, err)
	}
	w.printer[0].SetFault(fakeprinter.None)
	stuck := w.waitStuck(job.ID, Unknown)
	if stuck.Note == nil || !strings.Contains(*stuck.Note, "tờ 1 trong 2 tờ") {
		t.Errorf("staff must read what to look at, got %v", stuck.Note)
	}
	w.stays("printed again without asking", func() bool { return w.sheetsOf(job.ID) == 0 })

	// The printer is free for others meanwhile.
	w.waitState(w.submit(1).ID, StateDone)

	if _, err := w.q.Retry(w.ctx, job.ID); err != nil {
		t.Fatal(err)
	}
	done := w.waitState(job.ID, StateDone)
	if n := w.sheetsOf(job.ID); n != 2 || done.Note != nil {
		t.Errorf("got %d sheets, want 2; note %v", n, done.Note)
	}
	_, err = w.q.Retry(w.ctx, job.ID)
	wantError(t, err, "invalid_state")
}

func TestAbortedSheetGoesToStaff(t *testing.T) {
	w := newWorld(t, 1)
	w.printer[0].AbortNext()
	job := w.submit(1)
	w.waitStuck(job.ID, Unknown)
	w.stays("printed again without asking", func() bool { return w.sheetsOf(job.ID) == 0 })
	if _, err := w.q.Cancel(w.ctx, job.ID, "đã có tờ in"); err != nil {
		t.Fatal(err)
	}
	if got := w.job(job.ID); got.State != StateCancelled || *got.Note != "đã có tờ in" || got.FinishedAt == nil {
		t.Errorf("got %+v", got)
	}
}

func TestPausedQueueGoesToStaff(t *testing.T) {
	w := newWorld(t, 1)
	job := w.submitAndHold(1)
	w.printer[0].SetFault(fakeprinter.Paused)
	w.waitStuck(job.ID, Unknown)
	// Somebody resumes the queue. The old job must not come out by itself.
	w.printer[0].SetFault(fakeprinter.None)
	w.stays("printed after a resume", func() bool { return w.sheetsOf(job.ID) == 0 })
	if _, err := w.q.Retry(w.ctx, job.ID); err != nil {
		t.Fatal(err)
	}
	w.waitState(job.ID, StateDone)
	if n := w.sheetsOf(job.ID); n != 1 {
		t.Errorf("got %d sheets", n)
	}
}

func TestStuckJobGoesOnByItself(t *testing.T) {
	for fault, reason := range map[fakeprinter.Fault]Reason{
		fakeprinter.Jam: PaperJam, fakeprinter.Cover: CoverOpen, fakeprinter.Ink: InkEmpty, fakeprinter.Offline: PrinterOffline, fakeprinter.Slow: TooSlow,
	} {
		t.Run(string(reason), func(t *testing.T) {
			w := newWorld(t, 1)
			job := w.submitAndHold(3)
			w.printer[0].SetFault(fault)
			if stuck := w.waitStuck(job.ID, reason); *stuck.PrinterID != "a" {
				t.Errorf("got %+v", stuck)
			}
			status := w.status(0)
			switch fault {
			case fakeprinter.Slow:
				if status.State != "printing" || len(status.Reasons) != 0 {
					t.Errorf("got %+v", status)
				}
			case fakeprinter.Offline:
				if status.State != "offline" || !reflect.DeepEqual(status.Reasons, []Reason{PrinterOffline}) {
					t.Errorf("got %+v", status)
				}
			default:
				if status.State != "stopped" || !reflect.DeepEqual(status.Reasons, []Reason{reason}) {
					t.Errorf("got %+v", status)
				}
			}
			w.printer[0].SetFault(fakeprinter.None)
			w.waitState(job.ID, StateDone)
			w.stays("too many sheets", func() bool { return w.sheetsOf(job.ID) == 3 })
		})
	}
}

func TestPaperRunsOut(t *testing.T) {
	w := newWorld(t, 1)
	w.printer[0].LoadPaper(2)
	if _, err := w.q.PaperLoaded(w.ctx, "a", 3); err != nil {
		t.Fatal(err)
	}
	job := w.submit(4)
	w.waitStuck(job.ID, PaperEmpty)
	if s := w.status(0); s.SheetsLeft != 1 || !s.PaperLow || s.State != "stopped" {
		t.Errorf("got %+v", s)
	}
	_, err := w.q.PaperLoaded(w.ctx, "a", 21)
	wantError(t, err, "invalid_request")
	_, err = w.q.PaperLoaded(w.ctx, "z", 5)
	wantError(t, err, "printer_not_found")
	w.printer[0].LoadPaper(20)
	status, err := w.q.PaperLoaded(w.ctx, "a", 20)
	if err != nil || status.SheetsLeft != 20 || status.PaperLow {
		t.Fatalf("got %+v, %v", status, err)
	}
	w.waitState(job.ID, StateDone)
	if n, left := w.sheetsOf(job.ID), w.status(0).SheetsLeft; n != 4 || left != 18 {
		t.Errorf("got %d sheets and %d left", n, left)
	}
}

func TestPrintersTakeTurns(t *testing.T) {
	w := newWorld(t, 2)
	for range 3 {
		first, second := w.submit(1), w.submit(1)
		a, b := w.waitState(first.ID, StateDone), w.waitState(second.ID, StateDone)
		if *a.PrinterID == *b.PrinterID {
			t.Errorf("both jobs went to printer %s", *a.PrinterID)
		}
	}
	// One at a time too: the printer that rested longer is next.
	last := ""
	for range 4 {
		job := w.waitState(w.submit(1).ID, StateDone)
		if *job.PrinterID == last {
			t.Errorf("printer %s twice in a row", last)
		}
		last = *job.PrinterID
	}
}

func TestOtherPrinterTakesOnlyWaitingJobs(t *testing.T) {
	w := newWorld(t, 2)
	w.printer[0].SetFault(fakeprinter.Slow)
	w.printer[1].SetFault(fakeprinter.Slow)
	atA, atB := w.submit(1), w.submit(1)
	eventually(t, "both printers must have a job", func() bool {
		return w.job(atA.ID).State == StatePrinting && w.job(atB.ID).State == StatePrinting
	})
	if *w.job(atA.ID).PrinterID != "a" {
		atA, atB = atB, atA
	}
	waiting := []Job{w.submit(1), w.submit(2)}
	if s := w.status(0); s.WaitingJobs != 2 {
		t.Errorf("got %d waiting jobs, want 2", s.WaitingJobs)
	}
	w.printer[0].SetFault(fakeprinter.Jam)
	w.printer[1].SetFault(fakeprinter.None)
	w.waitStuck(atA.ID, PaperJam)
	for _, job := range waiting {
		if got := w.waitState(job.ID, StateDone); *got.PrinterID != "b" {
			t.Errorf("job went to %s", *got.PrinterID)
		}
	}
	w.waitState(atB.ID, StateDone)
	w.stays("the jammed sheet was printed elsewhere", func() bool { return w.sheetsOf(atA.ID) == 0 })
	w.printer[0].SetFault(fakeprinter.None)
	w.waitState(atA.ID, StateDone)
	if w.sheetsAt(0, atA.ID) != 1 || w.sheetsAt(1, atA.ID) != 0 {
		t.Error("the jammed sheet must come out of its own printer, once")
	}
}

func TestWaitingJobsTellStaffWhenNoPrinterWorks(t *testing.T) {
	w := newWorld(t, 1)
	w.printer[0].SetFault(fakeprinter.Cover)
	eventually(t, "the printer must be stopped", func() bool { return w.status(0).State == "stopped" })
	first, second := w.submit(1), w.submit(1)
	w.stays("too early", func() bool { return w.job(first.ID).State == StateWaiting })
	if got := w.waitStuck(first.ID, CoverOpen); got.PrinterID != nil {
		t.Errorf("got %+v", got)
	}
	w.waitStuck(second.ID, CoverOpen)
	if s := w.status(0); s.WaitingJobs != 2 {
		t.Errorf("got %d waiting jobs, want 2", s.WaitingJobs)
	}
	// Nothing was sent, so there is nothing to send again.
	if job, err := w.q.Retry(w.ctx, first.ID); err != nil || job.State != StateStuck {
		t.Errorf("got %+v, %v", job, err)
	}
	w.printer[0].SetFault(fakeprinter.None)
	w.waitState(first.ID, StateDone)
	w.waitState(second.ID, StateDone)
	if w.sheetsOf(first.ID) != 1 || w.sheetsOf(second.ID) != 1 {
		t.Error("each job must print once")
	}
}

func TestCancel(t *testing.T) {
	w := newWorld(t, 1)
	printing, waiting := w.submitAndHold(2), w.submit(1)
	// The line to the print queue is down while staff cancel.
	w.printer[0].SetFault(fakeprinter.Offline)
	for _, id := range []string{printing.ID, waiting.ID} {
		job, err := w.q.Cancel(w.ctx, id, "khách bỏ về")
		if err != nil || job.State != StateCancelled || *job.Note != "khách bỏ về" {
			t.Fatalf("got %+v, %v", job, err)
		}
		_, err = w.q.Cancel(w.ctx, id, "lần nữa")
		wantError(t, err, "invalid_state")
	}
	w.printer[0].SetFault(fakeprinter.None)
	next := w.submit(1)
	w.waitState(next.ID, StateDone)
	if n := w.sheetsOf(waiting.ID); n != 0 {
		t.Errorf("a cancelled waiting job printed %d sheets", n)
	}
	// The sheet that was on its way may come out, the second one may not.
	if n := w.sheetsOf(printing.ID); n > 1 {
		t.Errorf("a cancelled job printed %d sheets", n)
	}
	_, err := w.q.Cancel(w.ctx, next.ID, "x")
	wantError(t, err, "invalid_state")
	_, err = w.q.Cancel(w.ctx, newUUID(), "x")
	wantError(t, err, "job_not_found")
}

func TestReprintAndOldPictures(t *testing.T) {
	w := newWorld(t, 1)
	first := w.submit(1)
	w.waitState(first.ID, StateDone)
	again, err := w.q.Reprint(w.ctx, first.ID, 2, "bị sọc")
	if err != nil {
		t.Fatal(err)
	}
	if again.Kind != KindReprint || *again.ReprintOf != first.ID || again.Copies != 2 || *again.Note != "bị sọc" || again.BoothNumber != 1 {
		t.Errorf("got %+v", again)
	}
	w.waitState(again.ID, StateDone)
	third, err := w.q.Reprint(w.ctx, again.ID, 1, "vẫn sọc")
	if err != nil || *third.ReprintOf != first.ID {
		t.Errorf("a reprint of a reprint points at the first job, got %+v, %v", third, err)
	}
	w.waitState(third.ID, StateDone)
	if n := w.pictureFiles(); n != 3 {
		t.Errorf("got %d picture files, want 3", n)
	}

	// Only the first job is old enough to lose its picture.
	w.exec(`UPDATE print.jobs SET finished_at = now() - interval '2 hours' WHERE id = $1`, first.ID)
	stray := w.picDir + "/" + newUUID() + "-0123456789ab.png"
	if err := errors.Join(os.WriteFile(stray, nil, 0o600), os.Chtimes(stray, time.Time{}, time.Now().Add(-2*time.Hour))); err != nil {
		t.Fatal(err)
	}
	if err := w.q.clean(w.ctx); err != nil {
		t.Fatal(err)
	}
	if n := w.pictureFiles(); n != 2 {
		t.Errorf("got %d picture files, want 2", n)
	}
	_, err = w.q.Reprint(w.ctx, first.ID, 1, "x")
	wantError(t, err, "picture_deleted")

	w.printer[0].SetFault(fakeprinter.Slow)
	busy := w.submit(1)
	_, err = w.q.Reprint(w.ctx, busy.ID, 1, "x")
	wantError(t, err, "invalid_state")
}

func TestListByShopDay(t *testing.T) {
	w := newWorld(t, 1)
	w.printer[0].SetFault(fakeprinter.Jam)
	old, open, today := w.submit(1), w.submit(1), w.submit(1)
	// 23:30 and 00:30 at the shop are the same UTC day but not the same shop day.
	w.exec(`UPDATE print.jobs SET created_at = '2026-12-20T16:30:00Z', state = 'cancelled', reason = NULL, finished_at = now() WHERE id = $1`, old.ID)
	w.exec(`UPDATE print.jobs SET created_at = '2026-12-20T17:30:00Z' WHERE id = $1`, open.ID)
	ids := func(day string) []string {
		jobs, err := w.q.Jobs(w.ctx, day)
		if err != nil {
			t.Fatal(err)
		}
		out := []string{}
		for _, j := range jobs {
			out = append(out, j.ID)
		}
		return out
	}
	for day, want := range map[string][]string{
		"2026-12-20": {old.ID}, "2026-12-21": {open.ID}, "2026-12-22": {}, "": {today.ID, open.ID},
	} {
		if got := ids(day); !reflect.DeepEqual(got, want) {
			t.Errorf("day %q: got %v, want %v", day, got, want)
		}
	}
	for _, day := range []string{"2026-02-30", "hôm nay", "2026-1-1"} {
		_, err := w.q.Jobs(w.ctx, day)
		wantError(t, err, "invalid_request")
	}
}

func TestLiveChannel(t *testing.T) {
	w := newWorld(t, 1)
	events, stop, err := w.q.Subscribe(w.ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer stop()
	if e := <-events; e.Name != "printer" {
		t.Fatalf("the channel starts with the printers, got %s", e.Name)
	}
	job := w.submit(2)
	w.waitState(job.ID, StateDone)
	var states []State
	left := -1
	for len(states) == 0 || states[len(states)-1] != StateDone || left != 18 {
		select {
		case e := <-events:
			switch e.Name {
			case "print_job":
				var j Job
				if err := json.Unmarshal(e.Data, &j); err != nil {
					t.Fatal(err)
				}
				if len(states) == 0 || states[len(states)-1] != j.State {
					states = append(states, j.State)
				}
			case "printer":
				var p PrinterStatus
				if err := json.Unmarshal(e.Data, &p); err != nil {
					t.Fatal(err)
				}
				left = p.SheetsLeft
			}
		case <-time.After(5 * time.Second):
			t.Fatalf("no more events after %v, %d sheets left", states, left)
		}
	}
	want := []State{StateWaiting, StatePrinting, StateDone}
	if !reflect.DeepEqual(states, want) && !reflect.DeepEqual(states, want[1:]) {
		t.Errorf("got %v", states)
	}

	// A board that never reads is cut off and does not hold up the others.
	lazy, _ := w.q.live.subscribe(nil)
	for range waitingEvents + 1 {
		w.q.live.send(Event{"printer", nil})
	}
	n := 0
	for range lazy {
		n++
	}
	if n != waitingEvents {
		t.Errorf("got %d events before the end", n)
	}
}

func TestOnlyOneProgram(t *testing.T) {
	w := newWorld(t, 1)
	_, err := Open(w.ctx, w.dbURL, w.folder, w.cfg, w.q.log)
	if !errors.Is(err, ErrNotAlone) {
		t.Fatalf("got %v", err)
	}
}

func TestPrinterRemovedFromSettings(t *testing.T) {
	w := newWorld(t, 2)
	w.printer[1].SetFault(fakeprinter.Jam)
	eventually(t, "printer b must be stopped", func() bool { return w.status(1).State == "stopped" })
	job := w.submitAndHold(1)
	w.stop()
	w.printer[1].SetFault(fakeprinter.None)
	w.cfg.Printers = w.cfg.Printers[1:]
	w.start()
	w.waitStuck(job.ID, Unknown)
	w.stays("printed at the other printer without asking", func() bool { return w.sheetsAt(1, job.ID) == 0 })
}

func TestReasons(t *testing.T) {
	for _, c := range []struct {
		state int
		said  []string
		want  []Reason
	}{
		{ipp.PrinterIdle, []string{"none"}, nil},
		{ipp.PrinterProcessing, []string{"cups-ipp-conformance-failure-report", "cups-waiting-for-job-completed"}, nil},
		{ipp.PrinterProcessing, []string{"media-low-warning", "marker-supply-low-warning", "marker-waste-almost-full"}, nil},
		{ipp.PrinterProcessing, []string{"media-empty-warning"}, nil},
		{ipp.PrinterProcessing, []string{"media-empty-error", "cups-waiting-for-job-completed"}, []Reason{PaperEmpty}},
		{ipp.PrinterStopped, []string{"media-needed"}, []Reason{PaperEmpty}},
		{ipp.PrinterStopped, []string{"media-empty", "media-jam-error"}, []Reason{PaperJam, PaperEmpty}},
		{ipp.PrinterProcessing, []string{"offline-report"}, []Reason{PrinterOffline}},
		{ipp.PrinterStopped, []string{"paused"}, []Reason{Unknown}},
		{ipp.PrinterProcessing, []string{"marker-waste-full-error"}, []Reason{Unknown}},
		{ipp.PrinterStopped, nil, []Reason{Unknown}},
	} {
		if got := printerReasons(ipp.PrinterInfo{State: c.state, Reasons: c.said}); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%d %v: got %v, want %v", c.state, c.said, got, c.want)
		}
	}
	full := 100
	got := inks([]ipp.Marker{{Name: "Black", Type: "ink", Level: 100}, {Name: "Cyan", Type: "ink", Level: -2}, {Name: "Pad", Type: "waste-ink", Level: 5}})
	if want := []Ink{{"Black", &full}, {"Cyan", nil}}; !reflect.DeepEqual(got, want) {
		t.Errorf("got %+v", got)
	}
}
