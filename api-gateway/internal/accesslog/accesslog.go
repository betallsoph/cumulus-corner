package accesslog

import (
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

// Middleware logs one JSON line per request.
func Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		wrapped := &writer{ResponseWriter: w, requestID: RequestIDFromContext(r.Context())}
		next.ServeHTTP(wrapped, r)
		path := r.URL.Path
		if path == "" {
			path = "/"
		}
		slog.Info("access",
			"time", start.UTC().Format(time.RFC3339Nano),
			"requestId", wrapped.requestID,
			"deviceId", wrapped.deviceID,
			"deviceKind", wrapped.deviceKind,
			"shopId", wrapped.shopID,
			"method", r.Method,
			"path", hideVisitCode(path),
			"status", wrapped.status,
			"durationMs", time.Since(start).Milliseconds(),
			"bytes", wrapped.bytes,
		)
	})
}

// Whoever has the code of a visit can open the customer's photos (media.en.md, section 1).
var visitCode = regexp.MustCompile(`^(/api/media/.*?/sessions/[^/]{0,4})[^/]*`)

func hideVisitCode(path string) string { return visitCode.ReplaceAllString(path, "$1...") }

type writer struct {
	http.ResponseWriter
	status     int
	bytes      int
	requestID  string
	deviceID   string
	deviceKind string
	shopID     string
}

func (w *writer) WriteHeader(code int) {
	if w.status == 0 {
		w.status = code
	}
	w.requestID = w.Header().Get("X-Request-Id")
	w.ResponseWriter.WriteHeader(code)
}

func (w *writer) Write(p []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	if w.requestID == "" {
		w.requestID = w.Header().Get("X-Request-Id")
	}
	n, err := w.ResponseWriter.Write(p)
	w.bytes += n
	return n, err
}

// Flush forwards flush to the underlying writer when supported.
func (w *writer) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

// Unwrap returns the underlying ResponseWriter for http.ResponseController.
func (w *writer) Unwrap() http.ResponseWriter {
	return w.ResponseWriter
}

// SanitizeURLPath returns path without sensitive query parameters.
func SanitizeURLPath(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return raw
	}
	q := u.Query()
	q.Del("key")
	u.RawQuery = q.Encode()
	if u.RawQuery == "" {
		return u.Path
	}
	return u.Path + "?" + u.RawQuery
}

// ForbiddenSubstrings are values that must not appear in log lines.
func ForbiddenSubstrings(line, auth, keyQuery string) bool {
	if auth != "" && strings.Contains(line, auth) {
		return true
	}
	if keyQuery != "" && strings.Contains(line, keyQuery) {
		return true
	}
	if strings.Contains(line, "Authorization") {
		return true
	}
	return false
}
