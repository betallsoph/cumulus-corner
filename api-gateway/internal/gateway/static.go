package gateway

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog"
)

func newStaticHandler(prefix, root string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqID := accesslog.RequestIDFromContext(r.Context())
		if !strings.HasPrefix(r.URL.Path, prefix) && r.URL.Path+"/" != prefix {
			WriteError(w, reqID, http.StatusNotFound, "route_not_found", "route not found")
			return
		}
		rel := strings.TrimPrefix(r.URL.Path, strings.TrimSuffix(prefix, "/"))
		rel = strings.TrimPrefix(rel, "/")
		if rel == "" {
			rel = "index.html"
		}
		if strings.HasSuffix(rel, "/") {
			rel += "index.html"
		}
		clean := filepath.Clean(rel)
		if strings.Contains(clean, "..") {
			WriteError(w, reqID, http.StatusNotFound, "route_not_found", "route not found")
			return
		}
		path := filepath.Join(root, clean)
		info, err := os.Stat(path)
		if err != nil || info.IsDir() {
			WriteError(w, reqID, http.StatusNotFound, "route_not_found", "route not found")
			return
		}
		if filepath.Base(path) == "index.html" {
			w.Header().Set("Cache-Control", "no-cache")
		}
		http.ServeFile(w, r, path)
	})
}
