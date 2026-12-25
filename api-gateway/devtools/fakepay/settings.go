package fakepay

import (
	"encoding/json"
	"os"
	"path/filepath"
)

// Settings holds configurable fake payment server values (not hard-coded in business logic).
type Settings struct {
	DiscrepancyThresholdVnd int            `json:"discrepancyThresholdVnd"`
	ReportRecipients        []string       `json:"reportRecipients"`
	AddonAutoPaySeconds     int            `json:"addonAutoPaySeconds"`
	BoothDevices            map[string]int `json:"boothDevices"`
	// DeviceNames lists the iPads the opening checklist waits for.
	DeviceNames map[string]string `json:"deviceNames"`
	Checklists  ChecklistSettings `json:"checklists"`
}

// ChecklistSettings says when the shop opens and closes, and what the checklists find.
type ChecklistSettings struct {
	OpensAt              string   `json:"opensAt"`
	ClosesAt             string   `json:"closesAt"`
	ClosingMinutesBefore int      `json:"closingMinutesBefore"`
	NewDayAt             string   `json:"newDayAt"`
	Printers             []string `json:"printers"`
	// Silent names the checks that get no answer, to try red items, e.g. ["internet", "bank"].
	Silent []string `json:"silent"`
}

func defaultSettings() Settings {
	return Settings{
		DiscrepancyThresholdVnd: 10000,
		ReportRecipients: []string{
			"Area Manager (sample)",
			"Shop Owner (sample)",
		},
		AddonAutoPaySeconds: 8,
		BoothDevices:        map[string]int{"dev-booth-1": 1},
		Checklists: ChecklistSettings{
			OpensAt: "09:00", ClosesAt: "21:00", ClosingMinutesBefore: 15, NewDayAt: "04:00",
			Printers: []string{"Máy in 1"},
		},
	}
}

func normalizeSettings(st Settings) Settings {
	if st.DiscrepancyThresholdVnd <= 0 {
		st.DiscrepancyThresholdVnd = defaultSettings().DiscrepancyThresholdVnd
	}
	if len(st.ReportRecipients) == 0 {
		st.ReportRecipients = defaultSettings().ReportRecipients
	}
	if st.BoothDevices == nil {
		st.BoothDevices = map[string]int{}
	}
	return st
}

func loadSettings() Settings {
	st := defaultSettings()
	root, err := repoRoot()
	if err != nil {
		return st
	}
	b, err := os.ReadFile(filepath.Join(root, "api-gateway", "devtools", "fakepay", "settings.json"))
	if err != nil {
		return st
	}
	if err := json.Unmarshal(b, &st); err != nil {
		return defaultSettings()
	}
	return normalizeSettings(st)
}

// LoadSettingsFile reads settings from path; missing file falls back to defaults.
func LoadSettingsFile(path string) Settings {
	st := defaultSettings()
	b, err := os.ReadFile(path)
	if err != nil {
		return st
	}
	if err := json.Unmarshal(b, &st); err != nil {
		return defaultSettings()
	}
	return normalizeSettings(st)
}

// SetSettings replaces settings (tests).
func (s *Store) SetSettings(st Settings) {
	s.mu.Lock()
	s.settings = st
	s.mu.Unlock()
}

func (s *Store) recipientsLocked() []string {
	out := make([]string, len(s.settings.ReportRecipients))
	copy(out, s.settings.ReportRecipients)
	return out
}

func (s *Store) boothNumber(deviceID string) (int, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	n, ok := s.settings.BoothDevices[deviceID]
	return n, ok
}

func (s *Store) addonAutoPaySeconds() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.settings.AddonAutoPaySeconds > 0 {
		return s.settings.AddonAutoPaySeconds
	}
	return s.AutoPaySeconds
}
