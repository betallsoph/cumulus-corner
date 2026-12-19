package gateway

import (
	"net/http"
	"path"
	"strings"
)

// apiPathSuspicious reports paths that must not be routed or authenticated as-is.
func apiPathSuspicious(r *http.Request) bool {
	if r == nil || r.URL == nil {
		return true
	}
	p := r.URL.Path
	if p == "" {
		p = "/"
	}
	if path.Clean(p) != p {
		return true
	}
	if strings.Contains(p, "..") || strings.Contains(p, "//") {
		return true
	}
	lowerEsc := strings.ToLower(r.URL.EscapedPath())
	if encodedTraversal(lowerEsc) {
		return true
	}
	uri := r.RequestURI
	if i := strings.IndexByte(uri, '?'); i >= 0 {
		uri = uri[:i]
	}
	lowerURI := strings.ToLower(uri)
	if strings.Contains(uri, "..") || strings.Contains(uri, "//") {
		return true
	}
	if encodedTraversal(lowerURI) {
		return true
	}
	return false
}

func encodedTraversal(lower string) bool {
	return strings.Contains(lower, "%2e") || strings.Contains(lower, "%2f") || strings.Contains(lower, "%5c")
}
