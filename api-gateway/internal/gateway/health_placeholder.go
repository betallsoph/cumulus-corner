package gateway

import (
	"encoding/json"
	"net/http"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

func writeHealthPlaceholder(w http.ResponseWriter, cfg *config.Config, version string) {
	w.Header().Set("Content-Type", "application/json")
	services := make(map[string]string, len(cfg.Services))
	for name := range cfg.Services {
		services[name] = "up"
	}
	_ = json.NewEncoder(w).Encode(map[string]any{
		"version":  version,
		"services": services,
	})
}
