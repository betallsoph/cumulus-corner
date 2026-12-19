package gateway

import (
	"io"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

func TestProxyLiveAndNormalParallel(t *testing.T) {
	t.Parallel()
	var liveHit, normalHit int
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/pos/events" {
			liveHit++
			w.Header().Set("Content-Type", "text/event-stream")
			w.WriteHeader(200)
			fl, _ := w.(http.Flusher)
			_, _ = w.Write([]byte("event: status\ndata: {}\n\n"))
			fl.Flush()
			<-r.Context().Done()
			return
		}
		normalHit++
		w.WriteHeader(200)
	}))
	defer up.Close()

	srv, _, key, _ := testGateway(t, up.URL, 10)
	var wg sync.WaitGroup
	errCh := make(chan error, 2)

	wg.Add(1)
	go func() {
		defer wg.Done()
		req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/events", nil)
		req.Header.Set("Authorization", "Device "+key)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			errCh <- err
			return
		}
		defer resp.Body.Close()
		if resp.StatusCode != 200 {
			errCh <- err
			return
		}
		buf := make([]byte, 32)
		if _, err := resp.Body.Read(buf); err != nil && err != io.EOF {
			errCh <- err
		}
		time.Sleep(50 * time.Millisecond)
	}()

	wg.Add(1)
	go func() {
		defer wg.Done()
		for i := 0; i < 5; i++ {
			req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/payment/pos/status", nil)
			req.Header.Set("Authorization", "Device "+key)
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				errCh <- err
				return
			}
			resp.Body.Close()
			if resp.StatusCode != 200 {
				errCh <- err
				return
			}
		}
	}()

	wg.Wait()
	close(errCh)
	for err := range errCh {
		if err != nil {
			t.Fatal(err)
		}
	}
	if liveHit < 1 || normalHit < 5 {
		t.Fatalf("live=%d normal=%d", liveHit, normalHit)
	}
}
