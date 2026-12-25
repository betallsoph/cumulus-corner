package accesslog

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAccessLogFieldsAndNoSecrets(t *testing.T) {
	var buf bytes.Buffer
	old := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&buf, nil)))
	defer slog.SetDefault(old)

	deviceKey := "ccd_" + strings.Repeat("a", 43)
	h := Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Request-Id", "req-1")
		w.WriteHeader(201)
		_, _ = w.Write([]byte(`{"pin":"123456"}`))
	}))
	req := httptest.NewRequest(http.MethodPost, "/api/payment/pos/orders?key="+deviceKey, strings.NewReader(`{"packageId":"x"}`))
	req.Header.Set("Authorization", "Device "+deviceKey)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	line := buf.String()
	if !strings.Contains(line, "requestId") || !strings.Contains(line, "req-1") {
		t.Fatalf("missing fields: %s", line)
	}
	if ForbiddenSubstrings(line, deviceKey, deviceKey) {
		t.Fatalf("leaked secret: %s", line)
	}
	var m map[string]any
	if err := json.Unmarshal([]byte(strings.TrimSpace(line)), &m); err != nil {
		t.Fatal(err)
	}
	if m["path"].(string) != "/api/payment/pos/orders" {
		t.Fatalf("path logged with query: %v", m["path"])
	}
}

func TestAccessLogDeviceFields(t *testing.T) {
	var buf bytes.Buffer
	old := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&buf, nil)))
	defer slog.SetDefault(old)

	h := Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		SetDeviceForLog(w, DeviceFields{ID: "dev-9", Kind: "pos-ipad", Shop: "DL01"})
		w.WriteHeader(200)
	}))
	req := httptest.NewRequest(http.MethodGet, "/api/payment/pos/status", nil)
	req = req.WithContext(WithRequestID(req.Context(), "req-dev"))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	line := buf.String()
	if !strings.Contains(line, `"deviceId":"dev-9"`) {
		t.Fatalf("deviceId missing: %s", line)
	}
	if !strings.Contains(line, `"deviceKind":"pos-ipad"`) || !strings.Contains(line, `"shopId":"DL01"`) {
		t.Fatalf("device fields missing: %s", line)
	}
}

func TestVisitCodeIsNotLogged(t *testing.T) {
	const code = "Zm9vYmFyYmF6cXV4MTIzNA"
	for path, want := range map[string]string{
		"/api/media/booth/sessions/" + code + "/files/photo-1.jpg": "/api/media/booth/sessions/Zm9v.../files/photo-1.jpg",
		"/api/media/booth/sessions/" + code:                        "/api/media/booth/sessions/Zm9v...",
		"/api/print/booth/jobs/0b7a3c1e":                           "/api/print/booth/jobs/0b7a3c1e",
	} {
		if got := hideVisitCode(path); got != want {
			t.Errorf("got %s, want %s", got, want)
		}
	}
	var buf bytes.Buffer
	old := slog.Default()
	slog.SetDefault(slog.New(slog.NewJSONHandler(&buf, nil)))
	defer slog.SetDefault(old)
	Middleware(http.NotFoundHandler()).ServeHTTP(httptest.NewRecorder(),
		httptest.NewRequest(http.MethodPut, "/api/media/booth/sessions/"+code, nil))
	if strings.Contains(buf.String(), code) || !strings.Contains(buf.String(), "Zm9v...") {
		t.Errorf("got %s", buf.String())
	}
}
