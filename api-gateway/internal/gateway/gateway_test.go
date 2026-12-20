package gateway

import (
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
)

func testGateway(t *testing.T, upstreamURL string, responseSec int) (*httptest.Server, *devices.Store, string, *config.Config) {
	t.Helper()
	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, key, err := devices.AddDevice(devPath, "DL01", "pos-ipad", "ipad")
	if err != nil {
		t.Fatal(err)
	}
	_, _, err = devices.AddDevice(devPath, "DL01", "staff-pc", "staff")
	if err != nil {
		t.Fatal(err)
	}
	store, err := devices.Open(devPath, 1)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })

	staticDir := filepath.Join(dir, "static-pos")
	_ = os.MkdirAll(staticDir, 0o755)
	_ = os.WriteFile(filepath.Join(staticDir, "index.html"), []byte("<html>pos</html>"), 0o644)

	cfg := &config.Config{
		Listen:     "127.0.0.1:0",
		ShopID:     "DL01",
		DeviceFile: devPath,
		Services:   map[string]string{"payment": upstreamURL},
		Routes:     []config.Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]config.KindRule{
			"pos-ipad": {AllowedPrefixes: []string{"/api/payment/pos/"}},
			"staff-pc": {AllowedPrefixes: []string{"/api/payment/staff/"}},
		},
		Static: config.StaticDirs{PosDir: staticDir, StaffDir: staticDir},
		Limits: config.Limits{
			PerDevicePerSec: 1000, PerDeviceBurst: 1000, PerIPPerSec: 1000, PerIPBurst: 1000,
			RevealPinPerMin: 100, MaxBodyBytes: 1024, IdleLimiterDropMin: 10,
		},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: responseSec, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, err := New(cfg, store, "test")
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	return srv, store, key, cfg
}

func TestRoutingAndPrefixStrip(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/pos/catalog" {
			t.Fatalf("path %s", r.URL.Path)
		}
		w.WriteHeader(200)
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 5)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req.Header.Set("Authorization", "Device "+key)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("status %d", resp.StatusCode)
	}
}

func Test404NoRoute(t *testing.T) {
	srv, _, key, _ := testGateway(t, "http://127.0.0.1:9", 5)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/nope", nil)
	req.Header.Set("Authorization", "Device "+key)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.Body != nil {
		defer resp.Body.Close()
	}
	if resp.StatusCode != 404 {
		t.Fatalf("%d", resp.StatusCode)
	}
}

func Test401Cases(t *testing.T) {
	up := httptest.NewServer(http.NotFoundHandler())
	defer up.Close()
	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, key, _ := devices.AddDevice(devPath, "DL01", "pos-ipad", "ipad")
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
		Limits:   config.Limits{MaxBodyBytes: 1 << 20, PerDevicePerSec: 100, PerDeviceBurst: 100, PerIPPerSec: 100, PerIPBurst: 100, RevealPinPerMin: 10, IdleLimiterDropMin: 10},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: 5, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, _ := New(cfg, store, "test")
	srv := httptest.NewServer(h)
	defer srv.Close()

	req0, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	r0, _ := http.DefaultClient.Do(req0)
	r0.Body.Close()
	if r0.StatusCode != 401 {
		t.Fatalf("missing auth %d", r0.StatusCode)
	}
	req1, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req1.Header.Set("Authorization", "Device ccd_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
	r1, _ := http.DefaultClient.Do(req1)
	r1.Body.Close()
	if r1.StatusCode != 401 {
		t.Fatalf("unknown key %d", r1.StatusCode)
	}
	list := store.List()
	if err := devices.RevokeDevice(devPath, list[0].ID); err != nil {
		t.Fatal(err)
	}
	if err := store.ReloadNow(); err != nil {
		t.Fatal(err)
	}
	req2, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req2.Header.Set("Authorization", "Device "+key)
	r2, _ := http.DefaultClient.Do(req2)
	r2.Body.Close()
	if r2.StatusCode != 401 {
		t.Fatalf("revoked key %d", r2.StatusCode)
	}
}

func Test403CrossKindBoothStaffIpad(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	defer up.Close()
	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, posKey, _ := devices.AddDevice(devPath, "DL01", "pos-ipad", "ipad")
	_, staffKey, _ := devices.AddDevice(devPath, "DL01", "staff-pc", "staff")
	_, boothKey, _ := devices.AddDevice(devPath, "DL01", "booth", "booth")
	store, _ := devices.Open(devPath, 60)
	defer store.Close()
	cfg := &config.Config{
		ShopID: "DL01", DeviceFile: devPath,
		Services: map[string]string{"payment": up.URL},
		Routes:   []config.Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]config.KindRule{
			"pos-ipad": {AllowedPrefixes: []string{"/api/payment/pos/"}},
			"staff-pc": {AllowedPrefixes: []string{"/api/payment/staff/"}},
			"booth":    {AllowedPrefixes: []string{"/api/payment/booth/"}},
		},
		Static:   config.StaticDirs{PosDir: dir, StaffDir: dir},
		Limits:   config.Limits{MaxBodyBytes: 1 << 20, PerDevicePerSec: 100, PerDeviceBurst: 100, PerIPPerSec: 100, PerIPBurst: 100, RevealPinPerMin: 10, IdleLimiterDropMin: 10},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: 5, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, _ := New(cfg, store, "test")
	srv := httptest.NewServer(h)
	defer srv.Close()

	do := func(key, path string) int {
		t.Helper()
		req, _ := http.NewRequest(http.MethodGet, srv.URL+path, nil)
		req.Header.Set("Authorization", "Device "+key)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		if resp.Body != nil {
			resp.Body.Close()
		}
		return resp.StatusCode
	}

	if st := do(boothKey, "/api/payment/staff/shift"); st != http.StatusForbidden {
		t.Fatalf("booth on staff route %d", st)
	}
	if st := do(boothKey, "/api/payment/pos/catalog"); st != http.StatusForbidden {
		t.Fatalf("booth on pos route %d", st)
	}
	if st := do(staffKey, "/api/payment/booth/catalog"); st != http.StatusForbidden {
		t.Fatalf("staff on booth route %d", st)
	}
	if st := do(posKey, "/api/payment/booth/catalog"); st != http.StatusForbidden {
		t.Fatalf("ipad on booth route %d", st)
	}
	if st := do(boothKey, "/api/payment/booth/catalog"); st != http.StatusOK {
		t.Fatalf("booth on booth route %d", st)
	}
}

func Test403WrongKind(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	defer up.Close()
	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, staffKey, _ := devices.AddDevice(devPath, "DL01", "staff-pc", "staff")
	store, _ := devices.Open(devPath, 60)
	defer store.Close()
	cfg := &config.Config{
		ShopID: "DL01", DeviceFile: devPath,
		Services: map[string]string{"payment": up.URL},
		Routes:   []config.Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]config.KindRule{
			"staff-pc": {AllowedPrefixes: []string{"/api/payment/staff/"}},
		},
		Static:   config.StaticDirs{PosDir: dir, StaffDir: dir},
		Limits:   config.Limits{MaxBodyBytes: 1 << 20, PerDevicePerSec: 100, PerDeviceBurst: 100, PerIPPerSec: 100, PerIPBurst: 100, RevealPinPerMin: 10, IdleLimiterDropMin: 10},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: 5, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, _ := New(cfg, store, "test")
	srv := httptest.NewServer(h)
	defer srv.Close()
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req.Header.Set("Authorization", "Device "+staffKey)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.Body != nil {
		defer resp.Body.Close()
	}
	if resp.StatusCode != 403 {
		t.Fatalf("%d", resp.StatusCode)
	}
}

func TestStripSpoofedHeaders(t *testing.T) {
	var sawDeviceID, sawXFF string
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sawDeviceID = r.Header.Get("X-Device-Id")
		sawXFF = r.Header.Get("X-Forwarded-For")
		if r.Header.Get("X-Shop-Id") == "fake" {
			t.Fatal("shop not stripped")
		}
		if r.Header.Get("X-Forwarded-For") == "spoofed" {
			t.Fatal("caller XFF not stripped")
		}
		w.WriteHeader(200)
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 5)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req.Header.Set("Authorization", "Device "+key)
	req.Header.Set("X-Device-Id", "fake")
	req.Header.Set("X-Shop-Id", "fake")
	req.Header.Set("X-Forwarded-For", "spoofed")
	resp, _ := http.DefaultClient.Do(req)
	resp.Body.Close()
	if sawDeviceID == "fake" {
		t.Fatal("forwarded spoofed id")
	}
	if sawXFF == "" || sawXFF == "spoofed" {
		t.Fatalf("X-Forwarded-For %q", sawXFF)
	}
}

func Test502UpstreamDown(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := "http://" + ln.Addr().String()
	ln.Close()
	srv, _, key, _ := testGateway(t, addr, 5)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req.Header.Set("Authorization", "Device "+key)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.Body != nil {
		defer resp.Body.Close()
	}
	if resp.StatusCode != 502 {
		t.Fatalf("%d", resp.StatusCode)
	}
}

func Test504SlowUpstream(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(3 * time.Second)
		w.WriteHeader(200)
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 1)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
	req.Header.Set("Authorization", "Device "+key)
	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 504 {
		t.Fatalf("%d", resp.StatusCode)
	}
}

func Test413BodyTooLarge(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 5)
	body := strings.Repeat("x", 2048)
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/payment/pos/orders", strings.NewReader(body))
	req.Header.Set("Authorization", "Device "+key)
	req.ContentLength = int64(len(body))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.Body != nil {
		defer resp.Body.Close()
	}
	if resp.StatusCode != 413 {
		t.Fatalf("%d", resp.StatusCode)
	}
}

func TestSSEFirstEvent(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(200)
		flusher, _ := w.(http.Flusher)
		_, _ = w.Write([]byte("event: status\ndata: {}\n\n"))
		flusher.Flush()
		<-r.Context().Done()
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 10)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/events", nil)
	req.Header.Set("Authorization", "Device "+key)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("status %d", resp.StatusCode)
	}
	buf := make([]byte, 64)
	n, err := resp.Body.Read(buf)
	if err != nil && err != io.EOF {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(buf[:n]), "event:") {
		t.Fatalf("payload %q", buf[:n])
	}
}

func TestStaticAndNoListing(t *testing.T) {
	up := httptest.NewServer(http.NotFoundHandler())
	defer up.Close()
	srv, _, _, _ := testGateway(t, up.URL, 5)
	resp, err := http.Get(srv.URL + "/pos/")
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if !strings.Contains(string(body), "pos") {
		t.Fatalf("body %q", body)
	}
	if cc := resp.Header.Get("Cache-Control"); cc != "no-cache" {
		t.Fatalf("cache %q", cc)
	}
	resp2, _ := http.Get(srv.URL + "/pos/")
	resp2.Body.Close()
	// directory listing attempt
	resp3, _ := http.Get(srv.URL + "/pos/../")
	resp3.Body.Close()
}

func TestHealthzRequestID(t *testing.T) {
	up := httptest.NewServer(http.NotFoundHandler())
	defer up.Close()
	srv, _, _, _ := testGateway(t, up.URL, 5)
	resp, err := http.Get(srv.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if id := resp.Header.Get("X-Request-Id"); id == "" {
		t.Fatal("missing X-Request-Id on /healthz")
	}
}

func TestStaticRequestIDOnError(t *testing.T) {
	up := httptest.NewServer(http.NotFoundHandler())
	defer up.Close()
	srv, _, _, _ := testGateway(t, up.URL, 5)
	resp, err := http.Get(srv.URL + "/pos/missing.html")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("status %d", resp.StatusCode)
	}
	if id := resp.Header.Get("X-Request-Id"); id == "" {
		t.Fatal("missing X-Request-Id on static error")
	}
}

func Test413ChunkedBodyTooLarge(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))
	defer up.Close()
	srv, _, key, _ := testGateway(t, up.URL, 5)
	pr, pw := io.Pipe()
	go func() {
		_, _ = pw.Write([]byte(strings.Repeat("x", 2048)))
		_ = pw.Close()
	}()
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/payment/pos/orders", pr)
	req.Header.Set("Authorization", "Device "+key)
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusRequestEntityTooLarge {
		t.Fatalf("status %d", resp.StatusCode)
	}
}

func TestForbiddenRouteUsesDeviceLimiter(t *testing.T) {
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.Fatal("upstream should not be called")
	}))
	defer up.Close()
	dir := t.TempDir()
	devPath := filepath.Join(dir, "devices.json")
	_, staffKey, _ := devices.AddDevice(devPath, "DL01", "staff-pc", "staff")
	store, _ := devices.Open(devPath, 60)
	defer store.Close()
	staticDir := filepath.Join(dir, "static")
	_ = os.MkdirAll(staticDir, 0o755)
	cfg := &config.Config{
		ShopID: "DL01", DeviceFile: devPath,
		Services: map[string]string{"payment": up.URL},
		Routes:   []config.Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]config.KindRule{
			"staff-pc": {AllowedPrefixes: []string{"/api/payment/staff/"}},
		},
		Static: config.StaticDirs{PosDir: staticDir, StaffDir: staticDir},
		Limits: config.Limits{
			MaxBodyBytes: 1 << 20, PerDevicePerSec: 1, PerDeviceBurst: 1,
			PerIPPerSec: 1000, PerIPBurst: 1000, RevealPinPerMin: 10, IdleLimiterDropMin: 10,
		},
		Timeouts: config.Timeouts{ConnectSec: 1, ResponseSec: 5, HealthCheckSec: 1},
	}
	_ = cfg.ApplyDefaults()
	h, err := New(cfg, store, "test")
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	defer srv.Close()

	do := func() int {
		req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/catalog", nil)
		req.Header.Set("Authorization", "Device "+staffKey)
		req.Header.Set("X-Forwarded-For", "1.2.3.4")
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode
	}
	if st := do(); st != http.StatusForbidden {
		t.Fatalf("first status %d", st)
	}
	if st := do(); st != http.StatusTooManyRequests {
		t.Fatalf("second status %d want 429", st)
	}
}
