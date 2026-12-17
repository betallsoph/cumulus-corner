package main

import (
	"fmt"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

func runServe(configPath, version string) error {
	cfg, err := config.Load(configPath)
	if err != nil {
		return err
	}
	fmt.Printf("config loaded for listen %s (gateway runtime not started in scaffold)\n", cfg.Listen)
	return nil
}
