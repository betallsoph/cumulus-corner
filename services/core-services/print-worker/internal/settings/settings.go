// Package settings reads the settings file of one shop.
package settings

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"slices"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// Settings is the whole file. See settings.example.json.
type Settings struct {
	Listen             string         `json:"listen"`
	BoothDevices       map[string]int `json:"boothDevices"`
	PictureDir         string         `json:"pictureDir"`
	MaxPictureBytes    int64          `json:"maxPictureBytes"`
	KeepHoursAfterDone int            `json:"keepHoursAfterDone"`
	SlowLimitSeconds   int            `json:"slowLimitSeconds"`
	PollSeconds        int            `json:"pollSeconds"`
	CupsSocket         string         `json:"cupsSocket"`
	Printers           []Printer      `json:"printers"`
}

// Printer is one print queue. Options are sent as they are with every sheet.
type Printer struct {
	ID           string         `json:"id"`
	Name         string         `json:"name"`
	Address      string         `json:"address"`
	TrayCapacity int            `json:"trayCapacity"`
	PaperLowAt   int            `json:"paperLowAt"`
	Options      map[string]any `json:"options"`
}

func defaults() Settings {
	return Settings{
		Listen:             "127.0.0.1:7004",
		PictureDir:         "pictures",
		MaxPictureBytes:    20 << 20,
		KeepHoursAfterDone: 48,
		SlowLimitSeconds:   60,
		PollSeconds:        1,
	}
}

// Load reads the file and refuses to start on anything misspelled or impossible.
func Load(path string) (Settings, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return Settings{}, err
	}
	s := defaults()
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&s); err != nil {
		return Settings{}, fmt.Errorf("%s: %w", path, err)
	}
	if err := s.check(); err != nil {
		return Settings{}, fmt.Errorf("%s: %w", path, err)
	}
	return s, nil
}

var printerID = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,39}$`)

func (s Settings) check() error {
	if s.Listen == "" || s.PictureDir == "" {
		return errors.New("listen and pictureDir must not be empty")
	}
	if s.MaxPictureBytes <= 0 || s.KeepHoursAfterDone <= 0 || s.SlowLimitSeconds <= 0 || s.PollSeconds <= 0 {
		return errors.New("maxPictureBytes, keepHoursAfterDone, slowLimitSeconds and pollSeconds must be above 0")
	}
	for device, booth := range s.BoothDevices {
		if booth < 1 {
			return fmt.Errorf("boothDevices.%s: a booth number starts at 1", device)
		}
	}
	if len(s.Printers) == 0 {
		return errors.New("printers must list at least one printer")
	}
	for i, p := range s.Printers {
		if !printerID.MatchString(p.ID) {
			return fmt.Errorf("printers[%d].id must be small letters, digits and dashes", i)
		}
		if p.Name == "" {
			return fmt.Errorf("printer %s has no name", p.ID)
		}
		if slices.ContainsFunc(s.Printers[:i], func(o Printer) bool { return o.ID == p.ID || o.Address == p.Address }) {
			return fmt.Errorf("printer %s has the same id or address as another one", p.ID)
		}
		if _, err := ipp.NewClient(p.Address, s.CupsSocket); err != nil {
			return fmt.Errorf("printer %s: %w", p.ID, err)
		}
		if p.TrayCapacity < 1 || p.PaperLowAt < 0 || p.PaperLowAt >= p.TrayCapacity {
			return fmt.Errorf("printer %s: trayCapacity must be at least 1 and paperLowAt below it", p.ID)
		}
		if _, err := ipp.Options(p.Options); err != nil {
			return fmt.Errorf("printer %s: %w", p.ID, err)
		}
		if _, ok := p.Options["copies"]; ok {
			return fmt.Errorf("printer %s: do not set copies, every sheet is a job of its own", p.ID)
		}
	}
	return nil
}
