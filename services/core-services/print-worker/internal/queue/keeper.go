package queue

import (
	"context"
	"time"
)

const cleanEvery = time.Hour

// keep does what belongs to no single printer: tells staff about jobs that wait while no printer
// can print, and deletes old pictures.
func (q *Queue) keep(ctx context.Context) {
	tick := time.NewTicker(q.cfg.Poll)
	defer tick.Stop()
	var cleaned time.Time
	noneSince := time.Now()
	lastError := ""
	for {
		err := q.watchWaiting(ctx, &noneSince)
		if err == nil && time.Since(cleaned) > cleanEvery {
			cleaned = time.Now()
			err = q.clean(ctx)
		}
		if ctx.Err() != nil {
			return
		}
		text := ""
		if err != nil {
			text = err.Error()
		}
		if text != lastError && err != nil {
			q.log.Error("queue keeper cannot go on", "err", err)
		}
		lastError = text
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

// watchWaiting marks waiting jobs as stuck when no printer has been able to print for the slow
// limit, and puts them back in line when one can. A long line alone is not a problem.
func (q *Queue) watchWaiting(ctx context.Context, noneSince *time.Time) error {
	var reason Reason
	for _, w := range q.workers {
		trouble := w.troubled()
		if trouble == "" {
			*noneSince = time.Time{}
			return q.moveWaiting(ctx, `UPDATE print.jobs SET state = 'waiting', reason = NULL
				WHERE state = 'stuck' AND printer_id IS NULL RETURNING id::text`)
		}
		if reason == "" {
			reason = trouble
		}
	}
	if noneSince.IsZero() {
		*noneSince = time.Now()
	}
	if time.Since(*noneSince) <= q.cfg.SlowLimit {
		return nil
	}
	return q.moveWaiting(ctx, `UPDATE print.jobs SET state = 'stuck', reason = $1
		WHERE state = 'waiting' AND created_at < $2 RETURNING id::text`, reason, now().Add(-q.cfg.SlowLimit))
}

func (q *Queue) moveWaiting(ctx context.Context, sql string, args ...any) error {
	rows, err := q.pool.Query(ctx, sql, args...)
	if err != nil {
		return err
	}
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	for _, id := range ids {
		if _, err := q.changed(ctx, id); err != nil {
			return err
		}
	}
	if len(ids) > 0 {
		q.wakeAll()
	}
	return nil
}

// clean deletes pictures after the keep time, and files that belong to no job.
func (q *Queue) clean(ctx context.Context) error {
	rows, err := q.pool.Query(ctx, `UPDATE print.jobs j SET picture = NULL FROM
		(SELECT id, picture FROM print.jobs WHERE picture IS NOT NULL AND finished_at < $1 FOR UPDATE) old
		WHERE j.id = old.id RETURNING old.picture`, now().Add(-q.cfg.KeepAfterDone))
	if err != nil {
		return err
	}
	deleted := 0
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			rows.Close()
			return err
		}
		if err := q.pictures.Delete(name); err != nil {
			// The file has no job any more, so the next cleaning finds it below.
			q.log.Warn("cannot delete a picture", "err", err)
			continue
		}
		deleted++
	}
	if err := rows.Err(); err != nil {
		return err
	}
	// Files younger than an hour may belong to a job that is being saved right now.
	leftovers, err := q.pictures.Leftovers(time.Hour)
	if err != nil {
		return err
	}
	for _, name := range leftovers {
		var used bool
		if err := q.pool.QueryRow(ctx, `SELECT EXISTS (SELECT FROM print.jobs WHERE picture = $1)`, name).Scan(&used); err != nil {
			return err
		}
		if used {
			continue
		}
		if err := q.pictures.Delete(name); err != nil {
			return err
		}
		deleted++
	}
	if deleted > 0 {
		q.log.Info("old pictures deleted", "count", deleted)
	}
	return nil
}
