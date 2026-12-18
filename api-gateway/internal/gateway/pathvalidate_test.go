package gateway

import (
	"encoding/json"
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
		want bool
	}{
		{"clean", "/api/payment/pos/catalog", "/api/payment/pos/catalog", false},
		{"dotdot", "/api/payment/pos/../staff/orders", "/api/payment/pos/../staff/orders", true},
		{"doubleslash", "/api/payment/pos//catalog", "/api/payment/pos//catalog", true},
		{"encoded_dots_lower", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2e/staff/orders", true},
		{"encoded_dots_upper", "/api/payment/pos/catalog", "/api/payment/pos/%2E%2E/staff/orders", true},
		{"encoded_dots_mixed", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2E/staff/orders", true},
		{"encoded_slashes_lower", "/api/payment/pos/catalog", "/api/payment/pos/%2f%2fstaff/orders", true},
		{"encoded_slashes_upper", "/api/payment/pos/catalog", "/api/payment/pos/%2F%2Fstaff/orders", true},
		{"encoded_backslash_lower", "/api/payment/pos/catalog", "/api/payment/pos/%5c..%5cstaff/orders", true},
		{"encoded_backslash_upper", "/api/payment/pos/catalog", "/api/payment/pos/%5Cstaff/orders", true},
		{"path_clean_trailing_slash", "/api/payment/pos/catalog/", "/api/payment/pos/catalog/", true},
		{"path_clean_dot_segment", "/api/payment/pos/.", "/api/payment/pos/.", true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if tc.name == "path_clean_trailing_slash" || tc.name == "path_clean_dot_segment" {
				if strings.Contains(tc.path, "..") || strings.Contains(tc.path, "//") {
					t.Fatal("test path must not contain .. or //")
				}
			}
			req := httptest.NewRequest(http.MethodGet, "http://gw"+tc.path, nil)
			req.URL.Path = tc.path
			req.RequestURI = tc.uri
			if got := apiPathSuspicious(req); got != tc.want {
				t.Fatalf("suspicious=%v want %v", got, tc.want)
			}
		})
	}
}

func TestAPIPathTraversalBlocked(t *testing.T) {
	var upstreamHits atomic.Int32
	var upstreamPath atomic.Value
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		upstreamHits.Add(1)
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
	h, err := New(cfg, store, "test")
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	defer srv.Close()

	cases := []struct {
		name string
		path string
		uri  string
	}{
		{"dotdot", "/api/payment/pos/../staff/orders", "/api/payment/pos/../staff/orders"},
		{"doubleslash", "/api/payment/pos//staff/orders", "/api/payment/pos//staff/orders"},
		{"encoded_dots_lower", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2e/staff/orders"},
		{"encoded_dots_upper", "/api/payment/pos/catalog", "/api/payment/pos/%2E%2E/staff/orders"},
		{"encoded_dots_mixed", "/api/payment/pos/catalog", "/api/payment/pos/%2e%2E/staff/orders"},
		{"encoded_slashes_lower", "/api/payment/pos/catalog", "/api/payment/pos/%2f%2fstaff/orders"},
		{"encoded_slashes_upper", "/api/payment/pos/catalog", "/api/payment/pos/%2F%2Fstaff/orders"},
		{"encoded_backslash_lower", "/api/payment/pos/catalog", "/api/payment/pos/%5cstaff/orders"},
		{"encoded_backslash_upper", "/api/payment/pos/catalog", "/api/payment/pos/%5Cstaff/orders"},
		{"path_clean_trailing_slash", "/api/payment/pos/catalog/", "/api/payment/pos/catalog/"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if tc.name == "path_clean_trailing_slash" {
				if strings.Contains(tc.path, "..") || strings.Contains(tc.path, "//") {
					t.Fatal("path must fail only via path.Clean")
				}
			}
			upstreamHits.Store(0)
			upstreamPath.Store("")
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			req.Header.Set("Authorization", "Device "+posKey)
			req.RequestURI = tc.uri
			rec := httptest.NewRecorder()
			srv.Config.Handler.ServeHTTP(rec, req)
			assertRouteNotFound(t, rec)
			if upstreamHits.Load() != 0 {
				t.Fatalf("upstream hits %d", upstreamHits.Load())
			}
			if p, ok := upstreamPath.Load().(string); ok && p != "" {
				t.Fatalf("upstream saw path %q", p)
			}
		})
	}

	clientCases := []string{
		"/api/payment/pos/%2e%2e/staff/orders",
		"/api/payment/pos/%2E%2E/staff/orders",
		"/api/payment/pos/%2f%2fstaff/orders",
		"/api/payment/pos/%5cstaff/orders",
	}
	for _, rawPath := range clientCases {
		t.Run("client"+rawPath, func(t *testing.T) {
			upstreamHits.Store(0)
			upstreamPath.Store("")
			req, _ := http.NewRequest(http.MethodGet, srv.URL+rawPath, nil)
			req.Header.Set("Authorization", "Device "+posKey)
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			defer resp.Body.Close()
			if resp.StatusCode != http.StatusNotFound {
				t.Fatalf("status %d", resp.StatusCode)
			}
			var body struct {
				Error struct {
					Code string `json:"code"`
				} `json:"error"`
			}
			if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			if body.Error.Code != "route_not_found" {
				t.Fatalf("code %q", body.Error.Code)
			}
			if upstreamHits.Load() != 0 {
				t.Fatalf("upstream hits %d", upstreamHits.Load())
			}
		})
	}
}

func assertRouteNotFound(t *testing.T, rec *httptest.ResponseRecorder) {
	t.Helper()
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status %d body %s", rec.Code, rec.Body.String())
	}
	var body struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("json: %v body %s", err, rec.Body.String())
	}
	if body.Error.Code != "route_not_found" {
		t.Fatalf("code %q body %s", body.Error.Code, rec.Body.String())
	}
}
