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

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

type proxySet struct {
	proxy      *httputil.ReverseProxy
	prefix     string
	strip      bool
	upstream   *url.URL
	isUpstream func(*http.Request) bool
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
		proxy := &httputil.ReverseProxy{
			Transport: transport,
			Rewrite: func(pr *httputil.ProxyRequest) {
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
			},
			ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
				id, _ := r.Context().Value(ctxRequestID).(string)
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
			},
		}
		out[route.Prefix] = &proxySet{
			proxy:    proxy,
			prefix:   route.Prefix,
			strip:    route.StripPrefix,
			upstream: target,
		}
	}
	return out, nil
}

type ctxKey string

const ctxRequestID ctxKey = "requestID"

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

func forwardUpstream(ps *proxySet, cfg *config.Config, w http.ResponseWriter, r *http.Request, deviceID, deviceKind, shopID, requestID, clientIP string) {
	if isEventsPath(r.URL.Path) {
		ps.proxy.FlushInterval = -1
	} else {
		ps.proxy.FlushInterval = 0
	}
	stripSpoofedHeaders(r.Header)
	r.Header.Set("X-Device-Id", deviceID)
	r.Header.Set("X-Device-Kind", deviceKind)
	r.Header.Set("X-Shop-Id", shopID)
	r.Header.Set("X-Request-Id", requestID)
	r.Header.Set("X-Forwarded-For", clientIP)
	ctx := context.WithValue(r.Context(), ctxRequestID, requestID)
	r = r.WithContext(ctx)
	ps.proxy.ServeHTTP(&responseWithRequestID{ResponseWriter: w, id: requestID}, r)
}

type responseWithRequestID struct {
	http.ResponseWriter
	id string
}

func (w *responseWithRequestID) WriteHeader(code int) {
	w.Header().Set("X-Request-Id", w.id)
	w.ResponseWriter.WriteHeader(code)
}
