package gateway

import (
	"cmp"
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
	"sync"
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
	maxBody  int64
}

var transportCache sync.Map

// Routes to one service may wait for different times, so the times are part of the key.
type transportKey struct {
	base              string
	connect, response time.Duration
}

type serviceTransports struct {
	normal *http.Transport
	live   *http.Transport
}

func transportsForService(base string, connect, response time.Duration) *serviceTransports {
	key := transportKey{base, connect, response}
	if v, ok := transportCache.Load(key); ok {
		return v.(*serviceTransports)
	}
	pair := &serviceTransports{
		normal: newHTTPTransport(connect, response, false),
		live:   newHTTPTransport(connect, response, true),
	}
	actual, _ := transportCache.LoadOrStore(key, pair)
	return actual.(*serviceTransports)
}

func newHTTPTransport(connect, response time.Duration, live bool) *http.Transport {
	hdrTimeout := response
	if live {
		hdrTimeout = 0
	}
	return &http.Transport{
		Proxy: nil,
		DialContext: (&net.Dialer{
			Timeout: connect,
		}).DialContext,
		ResponseHeaderTimeout: hdrTimeout,
		ForceAttemptHTTP2:     true,
	}
}

func buildProxies(cfg *config.Config) (map[string]*proxySet, error) {
	out := make(map[string]*proxySet)
	connect := time.Duration(cfg.Timeouts.ConnectSec) * time.Second
	for _, route := range cfg.Routes {
		// The wait starts after the whole body went out, so a slow upload does not count.
		response := time.Duration(cmp.Or(route.ResponseSec, cfg.Timeouts.ResponseSec)) * time.Second
		raw := cfg.Services[route.Upstream]
		target, err := url.Parse(raw)
		if err != nil {
			return nil, err
		}
		route := route
		tr := transportsForService(raw, connect, response)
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
			pr.Out.Header.Del("X-Forwarded-For")
			if ip := clientIPFromContext(pr.In.Context()); ip != "" {
				pr.Out.Header.Set("X-Forwarded-For", ip)
			}
		}
		errHandler := proxyErrorHandler()
		normal := &httputil.ReverseProxy{
			Transport:     tr.normal,
			Rewrite:       rewrite,
			FlushInterval: 0,
			ErrorHandler:  errHandler,
		}
		live := &httputil.ReverseProxy{
			Transport:     tr.live,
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
			maxBody:  cmp.Or(route.MaxBodyBytes, cfg.Limits.MaxBodyBytes),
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

func isEventsPath(path string) bool {
	return strings.HasSuffix(path, "/events")
}

func forwardUpstream(ps *proxySet, w http.ResponseWriter, r *http.Request, deviceID, deviceKind, shopID, requestID, clientIP string) {
	stripSpoofedHeaders(r.Header)
	r.Header.Set("X-Device-Id", deviceID)
	r.Header.Set("X-Device-Kind", deviceKind)
	r.Header.Set("X-Shop-Id", shopID)
	r.Header.Set("X-Request-Id", requestID)
	ctx := accesslog.WithRequestID(r.Context(), requestID)
	ctx = withClientIP(ctx, clientIP)
	r = r.WithContext(ctx)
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
