package main

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/gateway"
)

func runServe(configPath, version string) error {
	cfg, err := config.Load(configPath)
	if err != nil {
		return err
	}
	store, err := devices.Open(cfg.DeviceFile, cfg.DeviceReloadIntervalSec)
	if err != nil {
		return err
	}
	defer store.Close()

	handler, err := gateway.New(cfg, store, version)
	if err != nil {
		return err
	}

	srv := &http.Server{
		Addr:    cfg.Listen,
		Handler: handler,
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}()

	fmt.Printf("cumulus-gateway %s listening on %s\n", version, cfg.Listen)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}
