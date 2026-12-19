package gateway

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

func TestCORSAllowedAndPreflight(t *testing.T) {
	cfg := &config.Config{CORSAllowedOrigins: []string{"http://localhost:5173"}}
	var hit bool
	h := corsMiddleware(cfg, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hit = true
		w.WriteHeader(200)
	}))
	req := httptest.NewRequest(http.MethodOptions, "/api/payment/pos/status", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 204 || hit {
		t.Fatalf("preflight code=%d hit=%v", rec.Code, hit)
	}
	if rec.Header().Get("Access-Control-Allow-Origin") == "" {
		t.Fatal("missing ACAO")
	}
	hit = false
	req2 := httptest.NewRequest(http.MethodGet, "/", nil)
	req2.Header.Set("Origin", "http://localhost:5173")
	rec2 := httptest.NewRecorder()
	h.ServeHTTP(rec2, req2)
	if !hit || rec2.Header().Get("Access-Control-Allow-Origin") == "" {
		t.Fatal("expected pass-through with CORS")
	}
}

func TestCORSRefused(t *testing.T) {
	cfg := &config.Config{CORSAllowedOrigins: []string{}}
	h := corsMiddleware(cfg, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	req := httptest.NewRequest(http.MethodOptions, "/", nil)
	req.Header.Set("Origin", "http://evil.example")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 403 {
		t.Fatalf("%d", rec.Code)
	}
}
