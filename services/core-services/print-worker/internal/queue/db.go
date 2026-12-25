package queue

import (
	"context"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Numbers for pg_advisory_lock; they only have to differ from the ones other services use.
const (
	migrationLock = 7_140_101
	aloneLock     = 7_140_102
)

// migrate runs migrations/NNNN_name.sql in order. A file that already ran must never change.
func migrate(ctx context.Context, pool *pgxpool.Pool) error {
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock($1)", migrationLock); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE SCHEMA IF NOT EXISTS print`); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS print.schema_migrations
			(name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return err
		}
		files, err := fs.Glob(migrations, "migrations/*.sql")
		if err != nil {
			return err
		}
		for _, name := range files {
			sql, err := migrations.ReadFile(name)
			if err != nil {
				return err
			}
			sum := sha256.Sum256(sql)
			checksum := hex.EncodeToString(sum[:])
			var before string
			err = tx.QueryRow(ctx, "SELECT checksum FROM print.schema_migrations WHERE name = $1", name).Scan(&before)
			switch {
			case err == nil && before == checksum:
				continue
			case err == nil:
				return fmt.Errorf("%s changed after it was applied; add a new file instead", name)
			case !errors.Is(err, pgx.ErrNoRows):
				return err
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("%s: %w", name, err)
			}
			if _, err := tx.Exec(ctx, "INSERT INTO print.schema_migrations (name, checksum) VALUES ($1, $2)", name, checksum); err != nil {
				return err
			}
		}
		return nil
	})
}

// ErrNotAlone means another print-worker already uses this database.
var ErrNotAlone = errors.New("another print-worker is running on this database")

// aloneGuard holds a database lock, so two copies of this program never print the same job.
type aloneGuard struct {
	config *pgx.ConnConfig
	mu     sync.Mutex
	conn   *pgx.Conn
}

// check returns nil while this program holds the lock, and takes it again after a lost connection.
func (g *aloneGuard) check(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.conn != nil {
		if g.conn.Ping(ctx) == nil {
			return nil
		}
		g.closeLocked()
	}
	conn, err := pgx.ConnectConfig(ctx, g.config)
	if err != nil {
		return err
	}
	var mine bool
	if err = conn.QueryRow(ctx, "SELECT pg_try_advisory_lock($1)", aloneLock).Scan(&mine); err == nil && !mine {
		err = ErrNotAlone
	}
	if err != nil {
		conn.Close(context.Background())
		return err
	}
	g.conn = conn
	return nil
}

func (g *aloneGuard) close() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.closeLocked()
}

func (g *aloneGuard) closeLocked() {
	if g.conn != nil {
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		_ = g.conn.Close(ctx)
		g.conn = nil
	}
}
