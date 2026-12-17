package health

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

func TestHealthOneServiceDown(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	defer up.Close()
	downURL := "http://127.0.0.1:1"
	cfg := &config.Config{
		Services: map[string]string{"ok": up.URL, "bad": downURL},
		Timeouts: config.Timeouts{HealthCheckSec: 1},
	}
	rec := httptest.NewRecorder()
	Handler(cfg, "v1")(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if rec.Code != 200 {
		t.Fatalf("%d", rec.Code)
	}
	var body JSON
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Services["ok"] != "up" || body.Services["bad"] != "down" {
		t.Fatalf("%v", body.Services)
	}
}
