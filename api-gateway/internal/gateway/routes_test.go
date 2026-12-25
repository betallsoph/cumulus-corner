package gateway

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
)

// exampleGateway runs the routes of config.example.json, with every service at one test server.
func exampleGateway(t *testing.T, upstream http.HandlerFunc, change func(*config.Config)) (url string, keys map[string]string) {
	t.Helper()
	up := httptest.NewServer(upstream)
	t.Cleanup(up.Close)
	cfg, err := config.Load(filepath.Join("..", "..", "config.example.json"))
	if err != nil {
		t.Fatal(err)
	}
	for name := range cfg.Services {
		cfg.Services[name] = up.URL
	}
	cfg.DeviceFile = filepath.Join(t.TempDir(), "devices.json")
	if change != nil {
		change(cfg)
	}
	keys = map[string]string{}
	for _, kind := range []string{"pos-ipad", "staff-pc", "booth"} {
		if _, keys[kind], err = devices.AddDevice(cfg.DeviceFile, "DL01", kind, kind); err != nil {
			t.Fatal(err)
		}
	}
	store, err := devices.Open(cfg.DeviceFile, 60)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { store.Close() })
	h, err := New(cfg, store, "test")
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	return srv.URL, keys
}

func send(t *testing.T, key, method, url string, body io.Reader) (*http.Response, string) {
	t.Helper()
	req, err := http.NewRequest(method, url, body)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Device "+key)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	text, _ := io.ReadAll(res.Body)
	return res, string(text)
}

func TestPrintAndMediaKinds(t *testing.T) {
	url, keys := exampleGateway(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, r.URL.Path+" "+r.Header.Get("X-Device-Kind"))
	}, nil)
	for _, c := range []struct {
		kind, path, want string
	}{
		{"booth", "/api/print/booth/jobs/1", "/booth/jobs/1 booth"},
		{"booth", "/api/media/booth/sessions/x", "/booth/sessions/x booth"},
		{"booth", "/api/print/staff/jobs", ""},
		{"booth", "/api/media/staff/x", ""},
		{"staff-pc", "/api/print/staff/jobs", "/staff/jobs staff-pc"},
		{"staff-pc", "/api/print/booth/jobs/1", ""},
		{"staff-pc", "/api/media/booth/sessions/x", ""},
		{"pos-ipad", "/api/print/staff/jobs", ""},
		{"pos-ipad", "/api/print/booth/jobs/1", ""},
		{"pos-ipad", "/api/media/booth/sessions/x", ""},
	} {
		res, body := send(t, keys[c.kind], http.MethodGet, url+c.path, nil)
		if c.want == "" {
			if res.StatusCode != http.StatusForbidden || !strings.Contains(body, "forbidden_route") {
				t.Errorf("%s on %s: got %d %s, want 403", c.kind, c.path, res.StatusCode, body)
			}
		} else if res.StatusCode != http.StatusOK || body != c.want {
			t.Errorf("%s on %s: got %d %q, want %q", c.kind, c.path, res.StatusCode, body, c.want)
		}
	}
}

func TestBodyLimitOfEachRoute(t *testing.T) {
	url, keys := exampleGateway(t, func(w http.ResponseWriter, r *http.Request) {
		n, err := io.Copy(io.Discard, r.Body)
		if err == nil && n > 0 {
			w.WriteHeader(http.StatusCreated)
		}
	}, nil)
	const mb = 1 << 20
	for _, c := range []struct {
		path string
		size int
		want int
	}{
		{"/api/payment/booth/addons", mb, 201},
		{"/api/payment/booth/addons", mb + 1, 413},
		{"/api/print/booth/jobs/1", 20 * mb, 201},
		{"/api/print/booth/jobs/1", 20*mb + 1, 413},
		{"/api/media/booth/sessions/x/files/video-1.mp4", 21 * mb, 201},
	} {
		for _, known := range []bool{true, false} {
			var body io.Reader = bytes.NewReader(make([]byte, c.size))
			if !known {
				// Without a length the gateway finds out only while it passes the body on.
				body = io.MultiReader(body)
			}
			if res, text := send(t, keys["booth"], http.MethodPut, url+c.path, body); res.StatusCode != c.want {
				t.Errorf("%s with %d bytes, length known %v: got %d %s, want %d", c.path, c.size, known, res.StatusCode, text, c.want)
			}
		}
	}
}

// A big file goes through piece by piece. If the gateway kept it in memory first, the service would
// see nothing until the booth had sent everything. A slow booth is not a slow service either.
func TestUploadStreams(t *testing.T) {
	arrived := make(chan string)
	url, keys := exampleGateway(t, func(w http.ResponseWriter, r *http.Request) {
		buf := make([]byte, 5)
		for range 2 {
			if _, err := io.ReadFull(r.Body, buf); err != nil {
				t.Errorf("upstream: %v", err)
				return
			}
			arrived <- string(buf)
		}
	}, func(cfg *config.Config) {
		for i := range cfg.Routes {
			cfg.Routes[i].ResponseSec = 1
		}
	})
	r, w := io.Pipe()
	done := make(chan int, 1)
	go func() {
		req, _ := http.NewRequest(http.MethodPut, url+"/api/media/booth/sessions/x/files/video-1.mp4", r)
		req.Header.Set("Authorization", "Device "+keys["booth"])
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Error(err)
			done <- 0
			return
		}
		res.Body.Close()
		done <- res.StatusCode
	}()
	for i, piece := range []string{"first", "other"} {
		if i == 1 {
			time.Sleep(1300 * time.Millisecond)
		}
		if _, err := io.WriteString(w, piece); err != nil {
			t.Fatal(err)
		}
		select {
		case got := <-arrived:
			if got != piece {
				t.Fatalf("got %q", got)
			}
		case <-time.After(5 * time.Second):
			t.Fatalf("%q did not reach the service while the booth was still sending", piece)
		}
	}
	w.Close()
	if status := <-done; status != http.StatusOK {
		t.Errorf("got %d", status)
	}
}

func TestResponseTimeOfEachRoute(t *testing.T) {
	url, keys := exampleGateway(t, func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(1500 * time.Millisecond)
	}, func(cfg *config.Config) { cfg.Timeouts.ResponseSec = 1 })
	if res, body := send(t, keys["booth"], http.MethodGet, url+"/api/print/booth/jobs/1", nil); res.StatusCode != 504 {
		t.Errorf("print has the common time: got %d %s", res.StatusCode, body)
	}
	if res, body := send(t, keys["booth"], http.MethodGet, url+"/api/media/booth/sessions/x", nil); res.StatusCode != 200 {
		t.Errorf("media has more time, although it is the same server here: got %d %s", res.StatusCode, body)
	}
}

func TestPrintLiveChannelHasNoTimeLimit(t *testing.T) {
	url, keys := exampleGateway(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/staff/events" {
			t.Errorf("path %s", r.URL.Path)
		}
		// Even the first byte may come later than the limit of a normal call.
		time.Sleep(1200 * time.Millisecond)
		out := http.NewResponseController(w)
		w.Header().Set("Content-Type", "text/event-stream")
		for _, name := range []string{"printer", "print_job"} {
			_, _ = io.WriteString(w, "event: "+name+"\ndata: {}\n\n")
			_ = out.Flush()
			time.Sleep(1200 * time.Millisecond)
		}
		<-r.Context().Done()
	}, func(cfg *config.Config) { cfg.Timeouts.ResponseSec = 1 })
	req, _ := http.NewRequestWithContext(t.Context(), http.MethodGet, url+"/api/print/staff/events", nil)
	req.Header.Set("Authorization", "Device "+keys["staff-pc"])
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	want := "event: printer\ndata: {}\n\nevent: print_job\ndata: {}\n\n"
	got := make([]byte, len(want))
	if _, err := io.ReadFull(res.Body, got); err != nil || string(got) != want {
		t.Errorf("got %d %q, %v", res.StatusCode, got, err)
	}
}
