package queue

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"slices"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/pictures"
)

// Vietnam has one time zone and no daylight saving time.
var shopZone = time.FixedZone("ICT", 7*60*60)

// Queue is the whole print queue of one shop.
type Queue struct {
	cfg      Config
	pool     *pgxpool.Pool
	guard    *aloneGuard
	pictures pictures.Folder
	log      *slog.Logger
	live     live
	workers  []*worker

	stop    context.CancelFunc
	running sync.WaitGroup

	// publish keeps events in order: each one is read from the database and sent under this lock.
	publish      sync.Mutex
	lastPrinters map[string]string
}

// Open prepares the database and starts one worker for each printer.
func Open(ctx context.Context, databaseURL string, folder pictures.Folder, cfg Config, log *slog.Logger) (*Queue, error) {
	poolConfig, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, err
	}
	if poolConfig.ConnConfig.ConnectTimeout == 0 {
		poolConfig.ConnConfig.ConnectTimeout = 5 * time.Second
	}
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		return nil, err
	}
	q := &Queue{
		cfg: cfg, pool: pool, pictures: folder, log: log, lastPrinters: map[string]string{},
		guard: &aloneGuard{config: poolConfig.ConnConfig.Copy()},
	}
	if err := q.prepare(ctx); err != nil {
		q.guard.close()
		pool.Close()
		return nil, err
	}
	running, stop := context.WithCancel(context.Background())
	q.stop = stop
	for i := range cfg.Printers {
		q.workers = append(q.workers, newWorker(q, i))
	}
	for _, w := range q.workers {
		q.running.Go(func() { w.run(running) })
	}
	q.running.Go(func() { q.keep(running) })
	return q, nil
}

func (q *Queue) prepare(ctx context.Context) error {
	// A program that just stopped may still hold the lock for a moment.
	var err error
	for range 50 {
		if err = q.guard.check(ctx); !errors.Is(err, ErrNotAlone) {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	if err != nil {
		return err
	}
	if err := migrate(ctx, q.pool); err != nil {
		return err
	}
	var ids []string
	for _, p := range q.cfg.Printers {
		ids = append(ids, p.ID)
		if _, err := q.pool.Exec(ctx,
			`INSERT INTO print.printers (id, sheets_left) VALUES ($1, $2)
			 ON CONFLICT (id) DO UPDATE SET sheets_left = least(printers.sheets_left, $2)`, p.ID, p.TrayCapacity); err != nil {
			return err
		}
	}
	return q.releaseUnknownPrinters(ctx, ids)
}

// releaseUnknownPrinters hands jobs of a printer that left the settings to staff.
func (q *Queue) releaseUnknownPrinters(ctx context.Context, ids []string) error {
	sheets, err := q.sheets(ctx, `s.state IN ('creating', 'sending', 'printing', 'cancelling') AND NOT s.printer_id = ANY($1)`, ids)
	if err != nil {
		return err
	}
	for _, s := range sheets {
		if _, err := q.settle(ctx, s, sheetHeld, textMaybePrinted(s.Number, s.Copies), false); err != nil {
			return err
		}
	}
	return nil
}

// Close stops the workers. Jobs stay in the database and go on at the next start.
func (q *Queue) Close() {
	q.stop()
	q.running.Wait()
	q.live.closeAll()
	q.guard.close()
	q.pool.Close()
}

// CloseBoards ends every live channel, so the web server can shut down.
func (q *Queue) CloseBoards() { q.live.closeAll() }

// Healthy returns nil when the database answers.
func (q *Queue) Healthy(ctx context.Context) error { return q.pool.Ping(ctx) }

func (q *Queue) wakeAll() {
	for _, w := range q.workers {
		w.wakeUp()
	}
}

const jobColumns = `id::text, booth_number, session_id, kind, copies, state, reason, printer_id,
	created_at, started_at, finished_at, reprint_of::text,
	CASE WHEN state = 'stuck' THEN coalesce(problem, note) ELSE note END`

func scanJob(row pgx.Row, more ...any) (Job, error) {
	var j Job
	err := row.Scan(append([]any{&j.ID, &j.BoothNumber, &j.SessionID, &j.Kind, &j.Copies, &j.State, &j.Reason, &j.PrinterID,
		&j.CreatedAt, &j.StartedAt, &j.FinishedAt, &j.ReprintOf, &j.Note}, more...)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return j, errJobNotFound
	}
	j.CreatedAt = j.CreatedAt.UTC()
	for _, t := range []*time.Time{j.StartedAt, j.FinishedAt} {
		if t != nil {
			*t = t.UTC()
		}
	}
	return j, err
}

// now is what PostgreSQL can store, so a time reads back the same.
func now() time.Time { return time.Now().UTC().Truncate(time.Millisecond) }

// Submission is a new job from a booth.
type Submission struct {
	ID          string
	DeviceID    string
	BoothNumber int
	SessionID   *string
	Kind        Kind
	Copies      int
}

// Submit saves the picture and the job, in this order. When it returns, a power cut loses neither.
// The same id again returns the job that is already there, and created is false.
func (q *Queue) Submit(ctx context.Context, s Submission, picture io.Reader) (job Job, created bool, err error) {
	hash := sha256.New()
	switch _, _, err := q.earlier(ctx, s); {
	case err == nil:
		if _, err := io.Copy(hash, picture); err != nil {
			return Job{}, false, err
		}
		job, err := q.sameJob(ctx, s, hash.Sum(nil))
		return job, false, err
	case !errors.Is(err, errJobNotFound):
		return Job{}, false, err
	}
	in, err := q.pictures.Receive(picture)
	if errors.Is(err, pictures.ErrNotASheet) {
		return Job{}, false, Invalid("%s", err)
	}
	if err != nil {
		return Job{}, false, err
	}
	// The content is part of the name: another picture sent with the same id at the same moment
	// can never replace this one.
	name := pictureName(s.ID, in.SHA256[:])
	if err := in.Keep(name); err != nil {
		in.Drop()
		return Job{}, false, err
	}
	job, err = scanJob(q.pool.QueryRow(ctx,
		`INSERT INTO print.jobs (id, device_id, booth_number, session_id, kind, copies, created_at, picture, picture_sha256)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING RETURNING `+jobColumns,
		s.ID, s.DeviceID, s.BoothNumber, s.SessionID, s.Kind, s.Copies, now(), name, in.SHA256[:]))
	if errors.Is(err, errJobNotFound) {
		// The same id arrived twice at once and the other call was first. If its picture differs,
		// ours stays as a file without a job until the next cleaning.
		job, err = q.sameJob(ctx, s, in.SHA256[:])
		return job, false, err
	}
	if err != nil {
		return Job{}, false, err
	}
	q.log.Info("job received", "job", job.ID, "booth", job.BoothNumber, "kind", job.Kind, "copies", job.Copies)
	q.wakeAll()
	if _, err := q.changed(ctx, job.ID); err != nil {
		q.log.Error("cannot tell the boards about a job", "job", job.ID, "err", err)
	}
	return job, true, nil
}

func pictureName(id string, sum []byte) string {
	return id + "-" + hex.EncodeToString(sum[:6]) + ".png"
}

func (q *Queue) earlier(ctx context.Context, s Submission) (Job, []byte, error) {
	var sum []byte
	job, err := scanJob(q.pool.QueryRow(ctx,
		`SELECT `+jobColumns+`, picture_sha256 FROM print.jobs WHERE id = $1`, s.ID), &sum)
	return job, sum, err
}

func (q *Queue) sameJob(ctx context.Context, s Submission, sum []byte) (Job, error) {
	job, before, err := q.earlier(ctx, s)
	if err != nil {
		return Job{}, err
	}
	if job.BoothNumber != s.BoothNumber || job.Copies != s.Copies || !slices.Equal(before, sum) {
		return Job{}, errConflict
	}
	return job, nil
}

// BoothJob returns a job of this booth.
func (q *Queue) BoothJob(ctx context.Context, id string, booth int) (Job, error) {
	return scanJob(q.pool.QueryRow(ctx,
		`SELECT `+jobColumns+` FROM print.jobs WHERE id = $1 AND booth_number = $2`, id, booth))
}

// Jobs returns the jobs of one shop day, newest first. Today's list has older open jobs too.
func (q *Queue) Jobs(ctx context.Context, day string) ([]Job, error) {
	today := time.Now().In(shopZone).Format(time.DateOnly)
	if day == "" {
		day = today
	}
	from, err := time.ParseInLocation(time.DateOnly, day, shopZone)
	if err != nil {
		return nil, Invalid("day must look like 2026-12-26")
	}
	rows, err := q.pool.Query(ctx, `SELECT `+jobColumns+` FROM print.jobs
		WHERE created_at >= $1 AND created_at < $2 OR $3 AND state NOT IN ('done', 'cancelled') AND created_at < $1
		ORDER BY seq DESC`, from, from.AddDate(0, 0, 1), day == today)
	if err != nil {
		return nil, err
	}
	jobs, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Job, error) { return scanJob(row) })
	if jobs == nil {
		jobs = []Job{}
	}
	return jobs, err
}

// changeJob runs one change with the job locked, then tells the boards and the workers.
func (q *Queue) changeJob(ctx context.Context, id string, change func(tx pgx.Tx, job Job) error) (Job, error) {
	err := pgx.BeginFunc(ctx, q.pool, func(tx pgx.Tx) error {
		job, err := lockJob(ctx, tx, id)
		if err != nil {
			return err
		}
		return change(tx, job)
	})
	if err != nil {
		return Job{}, err
	}
	q.wakeAll()
	return q.changed(ctx, id)
}

func lockJob(ctx context.Context, tx pgx.Tx, id string) (Job, error) {
	return scanJob(tx.QueryRow(ctx, `SELECT `+jobColumns+` FROM print.jobs WHERE id = $1 FOR UPDATE`, id))
}

// Retry is staff saying a stuck sheet did not come out. While the print queue still has the job
// there is nothing to send again: it goes on as soon as the printer can.
func (q *Queue) Retry(ctx context.Context, id string) (Job, error) {
	return q.changeJob(ctx, id, func(tx pgx.Tx, job Job) error {
		if job.State != StateStuck {
			return errState
		}
		tag, err := tx.Exec(ctx, `UPDATE print.sheets SET state = 'lost' WHERE job_id = $1 AND state = 'held'`, id)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		q.log.Info("staff send the job again", "job", id)
		_, err = tx.Exec(ctx, `UPDATE print.jobs
			SET state = 'waiting', reason = NULL, problem = NULL, printer_id = NULL WHERE id = $1`, id)
		return err
	})
}

// Cancel stops a job. A sheet that is already on its way may still come out.
func (q *Queue) Cancel(ctx context.Context, id, note string) (Job, error) {
	return q.changeJob(ctx, id, func(tx pgx.Tx, job Job) error {
		if job.State == StateDone || job.State == StateCancelled {
			return errState
		}
		q.log.Info("staff cancelled the job", "job", id)
		if _, err := tx.Exec(ctx, `UPDATE print.sheets SET state = CASE state WHEN 'held' THEN 'lost' ELSE 'cancelling' END
			WHERE job_id = $1 AND state IN ('creating', 'sending', 'printing', 'held')`, id); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `UPDATE print.jobs
			SET state = 'cancelled', reason = NULL, problem = NULL, note = $2, finished_at = $3 WHERE id = $1`, id, note, now())
		return err
	})
}

// Reprint makes a new job from the picture of an old one.
func (q *Queue) Reprint(ctx context.Context, id string, copies int, note string) (Job, error) {
	var picture *string
	first, err := scanJob(q.pool.QueryRow(ctx, `SELECT `+jobColumns+`, picture FROM print.jobs WHERE id = $1`, id), &picture)
	if err != nil {
		return Job{}, err
	}
	if first.State != StateDone && first.State != StateStuck {
		return Job{}, errState
	}
	if picture == nil {
		return Job{}, errPictureDeleted
	}
	file, err := q.pictures.Open(*picture)
	if errors.Is(err, os.ErrNotExist) {
		return Job{}, errPictureDeleted
	}
	if err != nil {
		return Job{}, err
	}
	defer file.Close()
	// Its own copy of the picture, so each job deletes only its own file.
	in, err := q.pictures.Receive(file)
	if err != nil {
		return Job{}, err
	}
	newID := newUUID()
	name := pictureName(newID, in.SHA256[:])
	if err := in.Keep(name); err != nil {
		in.Drop()
		return Job{}, err
	}
	if _, err := q.pool.Exec(ctx,
		`INSERT INTO print.jobs (id, device_id, booth_number, session_id, kind, copies, created_at, picture, picture_sha256, reprint_of, note)
		 SELECT $2, device_id, booth_number, session_id, 'reprint', $3, $4, $5, $6, coalesce(reprint_of, id), $7
		 FROM print.jobs WHERE id = $1`,
		id, newID, copies, now(), name, in.SHA256[:], note); err != nil {
		return Job{}, err
	}
	q.log.Info("staff reprint a job", "job", newID, "of", id, "copies", copies)
	q.wakeAll()
	return q.changed(ctx, newID)
}

func newUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

// PaperLoaded records how many sheets are in the tray now.
func (q *Queue) PaperLoaded(ctx context.Context, id string, sheets int) (PrinterStatus, error) {
	i := slices.IndexFunc(q.cfg.Printers, func(p PrinterConfig) bool { return p.ID == id })
	if i < 0 {
		return PrinterStatus{}, errPrinterNotFound
	}
	if capacity := q.cfg.Printers[i].TrayCapacity; sheets < 1 || sheets > capacity {
		return PrinterStatus{}, Invalid("sheets must be between 1 and %d", capacity)
	}
	if _, err := q.pool.Exec(ctx, `UPDATE print.printers SET sheets_left = $2, loaded_at = $3 WHERE id = $1`, id, sheets, now()); err != nil {
		return PrinterStatus{}, err
	}
	q.log.Info("staff loaded paper", "printer", id, "sheets", sheets)
	q.publishPrinters(ctx)
	q.workers[i].wakeUp()
	all, err := q.Printers(ctx)
	if err != nil {
		return PrinterStatus{}, err
	}
	return all[i], nil
}

// Printers returns every printer, in the order of the settings.
func (q *Queue) Printers(ctx context.Context) ([]PrinterStatus, error) {
	var waiting int
	if err := q.pool.QueryRow(ctx, `SELECT count(*) FROM print.jobs
		WHERE state = 'waiting' OR state = 'stuck' AND printer_id IS NULL`).Scan(&waiting); err != nil {
		return nil, err
	}
	var out []PrinterStatus
	for _, w := range q.workers {
		s := w.status()
		if err := q.pool.QueryRow(ctx, `SELECT sheets_left FROM print.printers WHERE id = $1`, s.ID).Scan(&s.SheetsLeft); err != nil {
			return nil, err
		}
		s.PaperLow = s.SheetsLeft <= w.cfg.PaperLowAt
		s.WaitingJobs = waiting
		out = append(out, s)
	}
	return out, nil
}

// Subscribe opens a live channel. It starts with the state of every printer.
func (q *Queue) Subscribe(ctx context.Context) (events <-chan Event, stop func(), err error) {
	q.publish.Lock()
	defer q.publish.Unlock()
	printers, err := q.Printers(ctx)
	if err != nil {
		return nil, nil, err
	}
	var first []Event
	for _, p := range printers {
		first = append(first, newEvent("printer", p))
	}
	events, stop = q.live.subscribe(first)
	return events, stop, nil
}

// changed sends the newest state of a job, and of the printers, to every board.
func (q *Queue) changed(ctx context.Context, id string) (Job, error) {
	ctx = context.WithoutCancel(ctx)
	q.publish.Lock()
	job, err := scanJob(q.pool.QueryRow(ctx, `SELECT `+jobColumns+` FROM print.jobs WHERE id = $1`, id))
	if err == nil {
		q.live.send(newEvent("print_job", job))
	}
	q.publish.Unlock()
	q.publishPrinters(ctx)
	return job, err
}

// publishPrinters sends each printer whose state is not the last one sent.
func (q *Queue) publishPrinters(ctx context.Context) {
	q.publish.Lock()
	defer q.publish.Unlock()
	printers, err := q.Printers(ctx)
	if err != nil {
		if ctx.Err() == nil {
			q.log.Error("cannot read the printers to publish them", "err", err)
		}
		return
	}
	for _, p := range printers {
		e := newEvent("printer", p)
		if q.lastPrinters[p.ID] != string(e.Data) {
			q.lastPrinters[p.ID] = string(e.Data)
			q.live.send(e)
		}
	}
}
