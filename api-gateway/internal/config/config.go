package config

import (
	"encoding/json"
	"fmt"
	"net/url"
	"os"
	"sort"
	"strings"
)

// Config is the gateway configuration loaded from a JSON file.
type Config struct {
	Listen                  string              `json:"listen"`
	ShopID                  string              `json:"shopId"`
	DeviceFile              string              `json:"deviceFile"`
	DeviceReloadIntervalSec int                 `json:"deviceReloadIntervalSec"`
	Services                map[string]string   `json:"services"`
	Routes                  []Route             `json:"routes"`
	DeviceKinds             map[string]KindRule `json:"deviceKinds"`
	Static                  StaticDirs          `json:"static"`
	Limits                  Limits              `json:"limits"`
	Timeouts                Timeouts            `json:"timeouts"`
	CORSAllowedOrigins      []string            `json:"corsAllowedOrigins"`
}

type Route struct {
	Prefix      string `json:"prefix"`
	Upstream    string `json:"upstream"`
	StripPrefix bool   `json:"stripPrefix"`
	// MaxBodyBytes and ResponseSec replace limits.maxBodyBytes and timeouts.responseSec for this
	// route. 0 keeps the common value.
	MaxBodyBytes int64 `json:"maxBodyBytes"`
	ResponseSec  int   `json:"responseSec"`
}

type KindRule struct {
	AllowedPrefixes []string `json:"allowedPrefixes"`
}

type StaticDirs struct {
	PosDir   string `json:"posDir"`
	StaffDir string `json:"staffDir"`
}

type Limits struct {
	PerDevicePerSec    float64 `json:"perDevicePerSec"`
	PerDeviceBurst     int     `json:"perDeviceBurst"`
	PerIPPerSec        float64 `json:"perIPPerSec"`
	PerIPBurst         int     `json:"perIPBurst"`
	RevealPinPerMin    float64 `json:"revealPinPerMin"`
	MaxBodyBytes       int64   `json:"maxBodyBytes"`
	IdleLimiterDropMin int     `json:"idleLimiterDropMin"`
}

type Timeouts struct {
	ConnectSec     int `json:"connectSec"`
	ResponseSec    int `json:"responseSec"`
	HealthCheckSec int `json:"healthCheckSec"`
}

// ApplyDefaults fills unset numeric fields with plan defaults. Does not validate.
func (c *Config) ApplyDefaults() error {
	return c.applyDefaults()
}

// Load reads and validates a config file.
func Load(path string) (*Config, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var raw Config
	if err := json.Unmarshal(data, &raw); err != nil {
		return nil, fmt.Errorf("config: parse JSON: %w", err)
	}
	if err := raw.applyDefaults(); err != nil {
		return nil, err
	}
	if err := raw.validate(); err != nil {
		return nil, err
	}
	return &raw, nil
}

func (c *Config) applyDefaults() error {
	if c.Listen == "" {
		c.Listen = "0.0.0.0:8080"
	}
	if c.DeviceReloadIntervalSec <= 0 {
		c.DeviceReloadIntervalSec = 2
	}
	if c.Limits.PerDevicePerSec == 0 {
		c.Limits.PerDevicePerSec = 20
	}
	if c.Limits.PerDeviceBurst == 0 {
		c.Limits.PerDeviceBurst = 100
	}
	if c.Limits.PerIPPerSec == 0 {
		c.Limits.PerIPPerSec = 5
	}
	if c.Limits.PerIPBurst == 0 {
		c.Limits.PerIPBurst = 10
	}
	if c.Limits.RevealPinPerMin == 0 {
		c.Limits.RevealPinPerMin = 10
	}
	if c.Limits.MaxBodyBytes == 0 {
		c.Limits.MaxBodyBytes = 1 << 20
	}
	if c.Limits.IdleLimiterDropMin == 0 {
		c.Limits.IdleLimiterDropMin = 10
	}
	if c.Timeouts.ConnectSec == 0 {
		c.Timeouts.ConnectSec = 2
	}
	if c.Timeouts.ResponseSec == 0 {
		c.Timeouts.ResponseSec = 10
	}
	if c.Timeouts.HealthCheckSec == 0 {
		c.Timeouts.HealthCheckSec = 1
	}
	return nil
}

func (c *Config) validate() error {
	if strings.TrimSpace(c.ShopID) == "" {
		return fieldErr("shopId", "must not be empty")
	}
	if strings.TrimSpace(c.DeviceFile) == "" {
		return fieldErr("deviceFile", "must not be empty")
	}
	if c.DeviceReloadIntervalSec <= 0 {
		return fieldErr("deviceReloadIntervalSec", "must be positive")
	}
	if len(c.Services) == 0 {
		return fieldErr("services", "must list at least one service")
	}
	for name, rawURL := range c.Services {
		if strings.TrimSpace(name) == "" {
			return fieldErr("services", "service name must not be empty")
		}
		u, err := url.Parse(rawURL)
		if err != nil || u.Scheme == "" || u.Host == "" {
			return fieldErr("services."+name, "must be a valid URL with scheme and host")
		}
	}
	if len(c.Routes) == 0 {
		return fieldErr("routes", "must list at least one route")
	}
	seenPrefix := map[string]struct{}{}
	for i, r := range c.Routes {
		if !strings.HasPrefix(r.Prefix, "/") {
			return fieldErr(fmt.Sprintf("routes[%d].prefix", i), "must start with /")
		}
		if _, dup := seenPrefix[r.Prefix]; dup {
			return fieldErr(fmt.Sprintf("routes[%d].prefix", i), "duplicate prefix "+r.Prefix)
		}
		seenPrefix[r.Prefix] = struct{}{}
		if strings.TrimSpace(r.Upstream) == "" {
			return fieldErr(fmt.Sprintf("routes[%d].upstream", i), "must not be empty")
		}
		if _, ok := c.Services[r.Upstream]; !ok {
			return fieldErr(fmt.Sprintf("routes[%d].upstream", i), "unknown service "+r.Upstream)
		}
		if r.MaxBodyBytes < 0 {
			return fieldErr(fmt.Sprintf("routes[%d].maxBodyBytes", i), "must not be negative")
		}
		if r.ResponseSec < 0 {
			return fieldErr(fmt.Sprintf("routes[%d].responseSec", i), "must not be negative")
		}
	}
	if c.Limits.PerDevicePerSec <= 0 {
		return fieldErr("limits.perDevicePerSec", "must be positive")
	}
	if c.Limits.PerDeviceBurst <= 0 {
		return fieldErr("limits.perDeviceBurst", "must be positive")
	}
	if c.Limits.PerIPPerSec <= 0 {
		return fieldErr("limits.perIPPerSec", "must be positive")
	}
	if c.Limits.PerIPBurst <= 0 {
		return fieldErr("limits.perIPBurst", "must be positive")
	}
	if c.Limits.RevealPinPerMin <= 0 {
		return fieldErr("limits.revealPinPerMin", "must be positive")
	}
	if c.Limits.MaxBodyBytes <= 0 {
		return fieldErr("limits.maxBodyBytes", "must be positive")
	}
	if c.Limits.IdleLimiterDropMin <= 0 {
		return fieldErr("limits.idleLimiterDropMin", "must be positive")
	}
	if c.Timeouts.ConnectSec <= 0 {
		return fieldErr("timeouts.connectSec", "must be positive")
	}
	if c.Timeouts.ResponseSec <= 0 {
		return fieldErr("timeouts.responseSec", "must be positive")
	}
	if c.Timeouts.HealthCheckSec <= 0 {
		return fieldErr("timeouts.healthCheckSec", "must be positive")
	}
	for _, origin := range c.CORSAllowedOrigins {
		if strings.TrimSpace(origin) == "" {
			return fieldErr("corsAllowedOrigins", "origin must not be empty")
		}
	}
	return nil
}

func fieldErr(field, msg string) error {
	return fmt.Errorf("config: %s: %s", field, msg)
}

// SortedRoutes returns routes sorted by prefix length descending (longest first).
func (c *Config) SortedRoutes() []Route {
	out := append([]Route(nil), c.Routes...)
	sort.Slice(out, func(i, j int) bool {
		if len(out[i].Prefix) != len(out[j].Prefix) {
			return len(out[i].Prefix) > len(out[j].Prefix)
		}
		return out[i].Prefix < out[j].Prefix
	})
	return out
}

// PublicHostPort returns host:port suitable for printed device links.
func (c *Config) PublicHostPort() string {
	host, port, _ := strings.Cut(c.Listen, ":")
	if host == "" || host == "0.0.0.0" || host == "::" {
		host = "localhost"
	}
	if port == "" {
		port = "8080"
	}
	return host + ":" + port
}
