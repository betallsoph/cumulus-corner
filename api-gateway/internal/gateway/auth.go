package gateway

import (
	"net/http"
	"strings"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
)

func parseDeviceKey(h string) string {
	const p = "Device "
	if !strings.HasPrefix(h, p) {
		return ""
	}
	return strings.TrimSpace(h[len(p):])
}

func allowedForKind(cfg *config.Config, kind, path string) bool {
	rule, ok := cfg.DeviceKinds[kind]
	if !ok {
		return false
	}
	for _, pref := range rule.AllowedPrefixes {
		if strings.HasPrefix(path, pref) {
			return true
		}
	}
	return false
}

type authResult int

const (
	authMissing authResult = iota
	authUnknown
	authRevoked
	authForbidden
	authOK
)

func authenticate(cfg *config.Config, store *devices.Store, path, authHeader string) (authResult, devices.Device) {
	key := parseDeviceKey(authHeader)
	if key == "" {
		return authMissing, devices.Device{}
	}
	d, err := store.LookupByKey(key)
	if err == devices.ErrUnknown {
		return authUnknown, devices.Device{}
	}
	if err == devices.ErrRevoked {
		return authRevoked, devices.Device{}
	}
	if err != nil {
		return authUnknown, devices.Device{}
	}
	if !allowedForKind(cfg, d.Kind, path) {
		return authForbidden, d
	}
	return authOK, d
}

func stripSpoofedHeaders(h http.Header) {
	h.Del("Authorization")
	h.Del("X-Device-Id")
	h.Del("X-Device-Kind")
	h.Del("X-Shop-Id")
	h.Del("X-Request-Id")
	h.Del("X-Forwarded-For")
}
