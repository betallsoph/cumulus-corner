package gateway

import (
	"net"
	"net/http"
	"strconv"
	"strings"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/health"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/limit"
)

// Handler is the root HTTP handler for the gateway.
type Handler struct {
	cfg         *config.Config
	devices     *devices.Store
	version     string
	routes      []config.Route
	proxies     map[string]*proxySet
	posStatic   http.Handler
	staffStatic http.Handler
	limiter     *limit.Store
}

// New builds the gateway HTTP handler.
func New(cfg *config.Config, store *devices.Store, version string) (http.Handler, error) {
	proxies, err := buildProxies(cfg)
	if err != nil {
		return nil, err
	}
	core := &Handler{
		cfg:         cfg,
		devices:     store,
		version:     version,
		routes:      cfg.SortedRoutes(),
		proxies:     proxies,
		posStatic:   newStaticHandler("/pos/", cfg.Static.PosDir),
		staffStatic: newStaticHandler("/staff/", cfg.Static.StaffDir),
		limiter:     limit.NewStore(cfg.Limits),
	}
	var h http.Handler = http.HandlerFunc(core.ServeHTTP)
	h = requestIDMiddleware(h)
	h = corsMiddleware(cfg, h)
	h = accesslog.Middleware(h)
	return h, nil
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	requestID := accesslog.RequestIDFromContext(r.Context())
	clientIP := clientIP(r)

	if r.URL.Path == "/healthz" {
		health.Handler(h.cfg, h.version)(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/pos/") || r.URL.Path == "/pos" {
		h.posStatic.ServeHTTP(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/staff/") || r.URL.Path == "/staff" {
		h.staffStatic.ServeHTTP(w, r)
		return
	}

	prefix, ps := h.matchRoute(r.URL.Path)
	if ps == nil {
		WriteError(w, requestID, http.StatusNotFound, "route_not_found", "route not found")
		return
	}

	if strings.HasPrefix(r.URL.Path, "/api/") {
		if apiPathSuspicious(r) {
			WriteError(w, requestID, http.StatusNotFound, "route_not_found", "route not found")
			return
		}
		ar, dev := authenticate(h.cfg, h.devices, r.URL.Path, r.Header.Get("Authorization"))
		knownDevice := ar == authOK || ar == authForbidden
		if knownDevice {
			accesslog.SetDeviceForLog(w, accesslog.DeviceFields{
				ID: dev.ID, Kind: dev.Kind, Shop: dev.ShopID,
			})
		}
		if allow, retry := h.limiter.Allow(r, dev.ID, knownDevice); !allow {
			w.Header().Set("Retry-After", strconv.Itoa(retry))
			WriteError(w, requestID, http.StatusTooManyRequests, "rate_limited", "rate limited")
			return
		}
		switch ar {
		case authMissing, authUnknown, authRevoked:
			WriteError(w, requestID, http.StatusUnauthorized, "unauthorized_device", "unauthorized device")
			return
		case authForbidden:
			WriteError(w, requestID, http.StatusForbidden, "forbidden_route", "forbidden route")
			return
		}
		if r.ContentLength > h.cfg.Limits.MaxBodyBytes {
			WriteError(w, requestID, http.StatusRequestEntityTooLarge, "request_too_large", "request body too large")
			return
		}
		if r.Body != nil && r.Method != http.MethodGet && r.Method != http.MethodHead {
			r.Body = http.MaxBytesReader(&maxBytesWriter{ResponseWriter: w, requestID: requestID}, r.Body, h.cfg.Limits.MaxBodyBytes)
		}
		_ = prefix
		forwardUpstream(ps, w, r, dev.ID, dev.Kind, dev.ShopID, requestID, clientIP)
		return
	}

	WriteError(w, requestID, http.StatusNotFound, "route_not_found", "route not found")
}

func (h *Handler) matchRoute(path string) (string, *proxySet) {
	for _, route := range h.routes {
		if strings.HasPrefix(path, route.Prefix) {
			return route.Prefix, h.proxies[route.Prefix]
		}
	}
	return "", nil
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
