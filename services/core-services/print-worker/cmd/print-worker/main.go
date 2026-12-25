// Command print-worker takes finished pictures from the booths and prints them. See README.md.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/api"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/pictures"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/queue"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/settings"
)

func main() {
	path := flag.String("settings", "settings.json", "settings file, see settings.example.json")
	flag.Parse()
	log := slog.New(slog.NewJSONHandler(os.Stderr, nil))
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, *path, os.Getenv("DATABASE_URL"), log); err != nil {
		log.Error("print-worker stopped", "err", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, settingsPath, databaseURL string, log *slog.Logger) error {
	if databaseURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	s, err := settings.Load(settingsPath)
	if err != nil {
		return err
	}
	cfg, err := queue.ConfigFrom(s)
	if err != nil {
		return err
	}
	folder, err := pictures.Open(s.PictureDir)
	if err != nil {
		return err
	}
	q, err := queue.Open(ctx, databaseURL, folder, cfg, log)
	if err != nil {
		return fmt.Errorf("cannot open the queue: %w", err)
	}
	defer q.Close()

	server := &http.Server{
		Addr:              s.Listen,
		Handler:           api.New(q, api.Config{Booths: s.BoothDevices, MaxPictureBytes: s.MaxPictureBytes, Ping: 15 * time.Second}, log),
		ReadHeaderTimeout: 10 * time.Second,
	}
	failed := make(chan error, 1)
	go func() { failed <- server.ListenAndServe() }()
	log.Info("print-worker is running", "listen", s.Listen, "printers", len(s.Printers), "booths", len(s.BoothDevices))
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	log.Info("print-worker is stopping")
	q.CloseBoards()
	closing, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return server.Shutdown(closing)
}
