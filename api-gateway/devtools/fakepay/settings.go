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
