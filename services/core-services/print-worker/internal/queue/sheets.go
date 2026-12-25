package queue

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

type sheetState string

// See the comment on print.sheets.state in the first migration.
const (
	sheetCreating   sheetState = "creating"
	sheetSending    sheetState = "sending"
	sheetPrinting   sheetState = "printing"
	sheetCancelling sheetState = "cancelling"
	sheetHeld       sheetState = "held"
	sheetDone       sheetState = "done"
	sheetLost       sheetState = "lost"
	sheetCancelled  sheetState = "cancelled"
)

// sheet is one try to print one sheet, with what the worker needs to know about its job.
type sheet struct {
	ID        int64
	JobID     string
	Number    int
	Copies    int
	PrinterID string
	IPPJob    *int
	Started   *int
	State     sheetState
	CreatedAt time.Time
	Picture   *string
	JobState  State
	JobReason *Reason
}

// name is the job name in the print queue. It is how a sheet is found again after a crash.
func (s *sheet) name() string {
	return fmt.Sprintf("cumulus-%s-s%d-t%d", s.JobID, s.Number, s.ID)
}

func (q *Queue) sheets(ctx context.Context, where string, args ...any) ([]*sheet, error) {
	return querySheets(ctx, q.pool, where, args...)
}

func querySheets(ctx context.Context, db interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}, where string, args ...any) ([]*sheet, error) {
	rows, err := db.Query(ctx, `SELECT s.id, s.job_id::text, s.number, j.copies, s.printer_id, s.ipp_job_id, s.ipp_started, s.state,
		s.created_at, j.picture, j.state, j.reason
		FROM print.sheets s JOIN print.jobs j ON j.id = s.job_id WHERE `+where, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (*sheet, error) {
		s := &sheet{}
		return s, row.Scan(&s.ID, &s.JobID, &s.Number, &s.Copies, &s.PrinterID, &s.IPPJob, &s.Started, &s.State,
			&s.CreatedAt, &s.Picture, &s.JobState, &s.JobReason)
	})
}

// active returns the sheet this printer holds now, or nil.
func (q *Queue) active(ctx context.Context, printerID string) (*sheet, error) {
	sheets, err := q.sheets(ctx, `s.printer_id = $1 AND s.state IN ('creating', 'sending', 'printing', 'cancelling')`, printerID)
	if err != nil || len(sheets) == 0 {
		return nil, err
	}
	return sheets[0], nil
}

// claim takes the oldest waiting job for this printer, or returns nil. The row in print.sheets is
// saved before the print queue hears anything.
func (q *Queue) claim(ctx context.Context, printerID string) (*sheet, error) {
	var claimed *sheet
	err := pgx.BeginFunc(ctx, q.pool, func(tx pgx.Tx) error {
		var id string
		err := tx.QueryRow(ctx, `SELECT id::text FROM print.jobs WHERE state = 'waiting' ORDER BY seq LIMIT 1 FOR UPDATE SKIP LOCKED`).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE print.jobs SET state = 'printing', printer_id = $2, started_at = coalesce(started_at, $3)
			WHERE id = $1`, id, printerID, now()); err != nil {
			return err
		}
		claimed, err = nextSheet(ctx, tx, id, printerID)
		return err
	})
	if err != nil || claimed == nil {
		return nil, err
	}
	_, err = q.changed(ctx, claimed.JobID)
	return claimed, err
}

func nextSheet(ctx context.Context, tx pgx.Tx, jobID, printerID string) (*sheet, error) {
	var id int64
	if err := tx.QueryRow(ctx, `INSERT INTO print.sheets (job_id, number, printer_id, state, created_at)
		SELECT $1, 1 + count(*), $2, 'creating', $3 FROM print.sheets WHERE job_id = $1 AND state = 'done' RETURNING id`,
		jobID, printerID, now()).Scan(&id); err != nil {
		return nil, err
	}
	sheets, err := querySheets(ctx, tx, `s.id = $1`, id)
	if err != nil {
		return nil, err
	}
	return sheets[0], nil
}

// maxTries is how often a sheet that never reached the print queue is sent again without asking staff.
const maxTries = 3

// settle ends one try and moves its job on. problem is the text for staff when the try is held.
// With goOn the same printer gets the next sheet of the job, which is returned.
func (q *Queue) settle(ctx context.Context, s *sheet, to sheetState, problem string, goOn bool) (*sheet, error) {
	var next *sheet
	var ended sheetState
	err := pgx.BeginFunc(ctx, q.pool, func(tx pgx.Tx) error {
		job, err := lockJob(ctx, tx, s.JobID)
		if err != nil {
			return err
		}
		if to == sheetLost {
			var lost int
			if err := tx.QueryRow(ctx, `SELECT count(*) FROM print.sheets WHERE job_id = $1 AND number = $2 AND state = 'lost'`,
				s.JobID, s.Number).Scan(&lost); err != nil {
				return err
			}
			if lost+1 >= maxTries {
				to, problem = sheetHeld, textNotDelivered
			}
		}
		// Staff may have cancelled the job since the caller looked. A sheet that came out still counts.
		if job.State == StateCancelled && to != sheetDone {
			to = sheetCancelled
		}
		tag, err := tx.Exec(ctx, `UPDATE print.sheets SET state = $2, finished_at = $3
			WHERE id = $1 AND state IN ('creating', 'sending', 'printing', 'cancelling')`, s.ID, to, now())
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		ended = to
		if to == sheetDone {
			if _, err := tx.Exec(ctx, `UPDATE print.printers SET sheets_left = greatest(sheets_left - 1, 0) WHERE id = $1`,
				s.PrinterID); err != nil {
				return err
			}
		}
		if job.State == StateCancelled {
			return nil
		}
		const wait = `UPDATE print.jobs SET state = 'waiting', reason = NULL, problem = NULL, printer_id = NULL WHERE id = $1`
		switch {
		case to == sheetHeld:
			_, err = tx.Exec(ctx, `UPDATE print.jobs SET state = 'stuck', reason = 'unknown', problem = $2 WHERE id = $1`, s.JobID, problem)
		case to == sheetDone && s.Number == s.Copies:
			_, err = tx.Exec(ctx, `UPDATE print.jobs SET state = 'done', reason = NULL, problem = NULL, finished_at = $2 WHERE id = $1`, s.JobID, now())
		case to == sheetDone && goOn:
			if _, err = tx.Exec(ctx, `UPDATE print.jobs SET state = 'printing', reason = NULL, problem = NULL WHERE id = $1`, s.JobID); err == nil {
				next, err = nextSheet(ctx, tx, s.JobID, s.PrinterID)
			}
		default:
			_, err = tx.Exec(ctx, wait, s.JobID)
		}
		return err
	})
	if err != nil || ended == "" {
		return nil, err
	}
	log := q.log.Info
	if ended == sheetHeld {
		log = q.log.Warn
	}
	log("sheet ended", "job", s.JobID, "sheet", s.Number, "of", s.Copies, "printer", s.PrinterID, "result", ended)
	_, err = q.changed(ctx, s.JobID)
	return next, err
}

// created saves the job number of the print queue. False means staff cancelled in the meantime.
func (q *Queue) created(ctx context.Context, s *sheet, ippJob int) (bool, error) {
	err := q.pool.QueryRow(ctx, `UPDATE print.sheets SET ipp_job_id = $2,
		state = CASE state WHEN 'creating' THEN 'sending' ELSE state END WHERE id = $1 RETURNING state`, s.ID, ippJob).Scan(&s.State)
	return s.State == sheetSending, err
}

// started saves when the print queue began to work on the sheet.
func (q *Queue) started(ctx context.Context, s *sheet, at int) error {
	_, err := q.pool.Exec(ctx, `UPDATE print.sheets SET ipp_started = $2 WHERE id = $1`, s.ID, at)
	return err
}

func (q *Queue) delivered(ctx context.Context, s *sheet) error {
	_, err := q.pool.Exec(ctx, `UPDATE print.sheets SET state = 'printing' WHERE id = $1 AND state = 'sending'`, s.ID)
	return err
}

// report shows staff how the job of an active sheet is doing. No reason means it is printing.
func (q *Queue) report(ctx context.Context, s *sheet, reason Reason) error {
	state, saved := StatePrinting, (*Reason)(nil)
	if reason != "" {
		state, saved = StateStuck, &reason
	}
	same := s.JobReason == saved || s.JobReason != nil && saved != nil && *s.JobReason == *saved
	if s.JobState == StateCancelled || s.JobState == state && same {
		return nil
	}
	tag, err := q.pool.Exec(ctx, `UPDATE print.jobs SET state = $2, reason = $3, problem = NULL
		WHERE id = $1 AND state IN ('printing', 'stuck')`, s.JobID, state, saved)
	if err != nil || tag.RowsAffected() == 0 {
		return err
	}
	if reason != "" {
		q.log.Warn("job is stuck", "job", s.JobID, "printer", s.PrinterID, "reason", reason)
	} else {
		q.log.Info("job goes on", "job", s.JobID, "printer", s.PrinterID)
	}
	_, err = q.changed(ctx, s.JobID)
	return err
}
