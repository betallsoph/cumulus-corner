package gateway

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
)

func TestAPIPathSuspiciousUnit(t *testing.T) {
	cases := []struct {
		name string
		path string
		uri  string
		ok   bool
	}{
		{"clean", "/api/payment/pos/catalog", "/api/payment/pos/catalog", false},
		{"dotdot", "/api/payment/pos/../staff/orders", "/api/payment/pos/../staff/orders", true},
		{"doubleslash", "/api/payment/pos//catalog", "/api/payment/pos//catalog", true},
		{"encoded", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2e/staff/orders", true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "http://gw"+tc.path, nil)
			req.URL.Path = tc.path
			req.RequestURI = tc.uri
			if got := apiPathSuspicious(req); got != tc.ok {
				t.Fatalf("suspicious=%v want %v", got, tc.ok)
			}
		})
	}
}

func TestAPIPathTraversalBlocked(t *testing.T) {
	var upstreamPath atomic.Value
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		upstreamPath.Store(r.URL.Path)
		w.WriteHeader(200)
	}))
	defer up.Close()

	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, posKey, _ := devices.AddDevice(devPath, "DL01", "pos-ipad", "ipad")
	store, _ := devices.Open(devPath, 1)
	defer store.Close()
	cfg := &config.Config{
		ShopID: "DL01", DeviceFile: devPath,
		Services: map[string]string{"payment": up.URL},
		Routes:   []config.Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]config.KindRule{
			"pos-ipad": {AllowedPrefixes: []string{"/api/payment/pos/"}},
		},
		Static:   config.StaticDirs{PosDir: dir, StaffDir: dir},
		Limits:   config.Limits{MaxBodyBytes: 1 << 20, PerDevicePerSec: 1000, PerDeviceBurst: 1000, PerIPPerSec: 1000, PerIPBurst: 1000, RevealPinPerMin: 10, IdleLimiterDropMin: 10},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: 5, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, _ := New(cfg, store, "test")
	srv := httptest.NewServer(h)
	defer srv.Close()

	direct := []struct {
		name string
		path string
		uri  string
	}{
		{"dotdot", "/api/payment/pos/../staff/orders", "/api/payment/pos/../staff/orders"},
		{"doubleslash", "/api/payment/pos//staff/orders", "/api/payment/pos//staff/orders"},
		{"encoded_dots", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2e/staff/orders"},
		{"encoded_slashes", "/api/payment/pos/catalog", "/api/payment/pos/%2f%2fstaff/orders"},
	}
	for _, tc := range direct {
		t.Run(tc.name, func(t *testing.T) {
			upstreamPath.Store("")
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			req.Header.Set("Authorization", "Device "+posKey)
			req.RequestURI = tc.uri
			rec := httptest.NewRecorder()
			srv.Config.Handler.ServeHTTP(rec, req)
			if rec.Code != http.StatusNotFound {
				t.Fatalf("status %d", rec.Code)
			}
			if p, ok := upstreamPath.Load().(string); ok && p != "" {
				t.Fatalf("upstream saw path %q", p)
			}
		})
	}

	upstreamPath.Store("")
	resp, err := http.Get(srv.URL + "/api/payment/pos/%2e%2e/staff/orders")
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("encoded URL status %d", resp.StatusCode)
	}
	if p, ok := upstreamPath.Load().(string); ok && p != "" {
		t.Fatalf("upstream saw path %q", p)
	}
}