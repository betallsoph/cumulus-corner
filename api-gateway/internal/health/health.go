package health

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

// JSON is the /healthz response shape.
type JSON struct {
	Version  string            `json:"version"`
	Services map[string]string `json:"services"`
}

// Handler serves GET /healthz.
func Handler(cfg *config.Config, version string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if id := accesslog.RequestIDFromContext(r.Context()); id != "" {
			w.Header().Set("X-Request-Id", id)
		}
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		states := map[string]string{}
		for name, base := range cfg.Services {
			states[name] = probe(base, time.Duration(cfg.Timeouts.HealthCheckSec)*time.Second)
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(JSON{Version: version, Services: states})
	}
}

func probe(base string, timeout time.Duration) string {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"/healthz", nil)
	if err != nil {
		return "down"
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "down"
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "down"
	}
	return "up"
}
