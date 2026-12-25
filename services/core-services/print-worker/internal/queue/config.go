package queue

import (
	"fmt"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/settings"
)

// ConfigFrom turns the settings file into a Config.
func ConfigFrom(s settings.Settings) (Config, error) {
	cfg := Config{
		SlowLimit:     time.Duration(s.SlowLimitSeconds) * time.Second,
		Poll:          time.Duration(s.PollSeconds) * time.Second,
		OfflineAfter:  5 * time.Second,
		KeepAfterDone: time.Duration(s.KeepHoursAfterDone) * time.Hour,
	}
	for _, p := range s.Printers {
		client, err := ipp.NewClient(p.Address, s.CupsSocket)
		if err != nil {
			return Config{}, fmt.Errorf("printer %s: %w", p.ID, err)
		}
		options, err := ipp.Options(p.Options)
		if err != nil {
			return Config{}, fmt.Errorf("printer %s: %w", p.ID, err)
		}
		cfg.Printers = append(cfg.Printers, PrinterConfig{
			ID: p.ID, Name: p.Name, TrayCapacity: p.TrayCapacity, PaperLowAt: p.PaperLowAt, Client: client, Options: options,
		})
	}
	return cfg, nil
}
