package fakepay

import (
	"fmt"
	"net/http"
	"sync"
)

type sseWriter struct {
	w    http.ResponseWriter
	mu   sync.Mutex
	done chan struct{}
}

func newSSE(w http.ResponseWriter) (*sseWriter, bool) {
	fl, ok := w.(http.Flusher)
	if !ok {
		return nil, false
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.WriteHeader(http.StatusOK)
	fl.Flush()
	return &sseWriter{w: w, done: make(chan struct{})}, true
}

func (s *sseWriter) send(event string, data string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	select {
	case <-s.done:
		return
	default:
	}
	if event != "" {
		_, _ = fmt.Fprintf(s.w, "event: %s\n", event)
	}
	if data != "" {
		_, _ = fmt.Fprintf(s.w, "data: %s\n", data)
	}
	_, _ = fmt.Fprint(s.w, "\n")
	s.w.(http.Flusher).Flush()
}

func (s *sseWriter) ping() {
	s.mu.Lock()
	defer s.mu.Unlock()
	select {
	case <-s.done:
		return
	default:
	}
	_, _ = fmt.Fprint(s.w, ": ping\n\n")
	s.w.(http.Flusher).Flush()
}

func (s *sseWriter) close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	select {
	case <-s.done:
	default:
		close(s.done)
	}
}
