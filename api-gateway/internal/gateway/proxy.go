package gateway

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

type proxySet struct {
	normal   *httputil.ReverseProxy
	live     *httputil.ReverseProxy
	prefix   string
	strip    bool
	upstream *url.URL
}

func buildProxies(cfg *config.Config) (map[string]*proxySet, error) {
	out := make(map[string]*proxySet)
	for _, route := range cfg.Routes {
		raw := cfg.Services[route.Upstream]
		target, err := url.Parse(raw)
		if err != nil {
			return nil, err
		}
		route := route
		transport := &adaptiveTransport{
			connect:  time.Duration(cfg.Timeouts.ConnectSec) * time.Second,
			response: time.Duration(cfg.Timeouts.ResponseSec) * time.Second,
		}
		rewrite := func(pr *httputil.ProxyRequest) {
			pr.Out.URL.Scheme = target.Scheme
			pr.Out.URL.Host = target.Host
			pr.Out.Host = target.Host
			outPath := pr.In.URL.Path
			if route.StripPrefix && strings.HasPrefix(outPath, route.Prefix) {
				outPath = strings.TrimPrefix(outPath, route.Prefix)
				if outPath == "" {
					outPath = "/"
				} else if !strings.HasPrefix(outPath, "/") {
					outPath = "/" + outPath
				}
			}
			pr.Out.URL.Path = outPath
			pr.Out.URL.RawQuery = pr.In.URL.RawQuery
		}
		errHandler := proxyErrorHandler()
		normal := &httputil.ReverseProxy{
			Transport:     transport,
			Rewrite:       rewrite,
			FlushInterval: 0,
			ErrorHandler:  errHandler,
		}
		live := &httputil.ReverseProxy{
			Transport:     transport,
			Rewrite:       rewrite,
			FlushInterval: -1,
			ErrorHandler:  errHandler,
		}
		out[route.Prefix] = &proxySet{
			normal:   normal,
			live:     live,
			prefix:   route.Prefix,
			strip:    route.StripPrefix,
			upstream: target,
		}
	}
	return out, nil
}

func proxyErrorHandler() func(http.ResponseWriter, *http.Request, error) {
	return func(w http.ResponseWriter, r *http.Request, err error) {
		id := accesslog.RequestIDFromContext(r.Context())
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			WriteError(w, id, http.StatusRequestEntityTooLarge, "request_too_large", "request body too large")
			return
		}
		if errors.Is(err, context.DeadlineExceeded) {
			WriteError(w, id, http.StatusGatewayTimeout, "upstream_timeout", "upstream timed out")
			return
		}
		var netErr net.Error
		if errors.As(err, &netErr) && netErr.Timeout() {
			WriteError(w, id, http.StatusGatewayTimeout, "upstream_timeout", "upstream timed out")
			return
		}
		WriteError(w, id, http.StatusBadGateway, "upstream_unavailable", "upstream unavailable")
	}
}

type adaptiveTransport struct {
	connect  time.Duration
	response time.Duration
}

func (t *adaptiveTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	tr := &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout: t.connect,
		}).DialContext,
		ResponseHeaderTimeout: t.response,
	}
	if isEventsPath(req.URL.Path) {
		tr.ResponseHeaderTimeout = 0
	}
	return tr.RoundTrip(req)
}

func isEventsPath(path string) bool {
	return strings.HasSuffix(path, "/events")
}

func forwardUpstream(ps *proxySet, w http.ResponseWriter, r *http.Request, deviceID, deviceKind, shopID, requestID, clientIP string) {
	stripSpoofedHeaders(r.Header)
	r.Header.Set("X-Device-Id", deviceID)
	r.Header.Set("X-Device-Kind", deviceKind)
	r.Header.Set("X-Shop-Id", shopID)
	r.Header.Set("X-Request-Id", requestID)
	r.Header.Set("X-Forwarded-For", clientIP)
	r = r.WithContext(accesslog.WithRequestID(r.Context(), requestID))
	proxy := ps.normal
	if isEventsPath(r.URL.Path) {
		proxy = ps.live
	}
	proxy.ServeHTTP(w, r)
}

type responseWithRequestID struct {
	http.ResponseWriter
	id string
}

func (w *responseWithRequestID) WriteHeader(code int) {
	w.Header().Set("X-Request-Id", w.id)
	w.ResponseWriter.WriteHeader(code)
}

func (w *responseWithRequestID) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (w *responseWithRequestID) Unwrap() http.ResponseWriter {
	return w.ResponseWriter
}