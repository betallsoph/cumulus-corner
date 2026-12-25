package config

import (
	"path/filepath"
	"strings"
	"testing"
)

func validConfig() *Config {
	return &Config{
		Listen:                  "0.0.0.0:8080",
		ShopID:                  "DL01",
		DeviceFile:              "./devices.json",
		DeviceReloadIntervalSec: 2,
		Services: map[string]string{
			"payment": "http://127.0.0.1:7001",
		},
		Routes: []Route{{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true}},
		DeviceKinds: map[string]KindRule{
			"pos-ipad": {AllowedPrefixes: []string{"/api/payment/pos/"}},
		},
		Static: StaticDirs{PosDir: "./dist/pos", StaffDir: "./dist/staff"},
		Limits: Limits{
			PerDevicePerSec:    20,
			PerDeviceBurst:     40,
			PerIPPerSec:        5,
			PerIPBurst:         10,
			RevealPinPerMin:    10,
			MaxBodyBytes:       1 << 20,
			IdleLimiterDropMin: 10,
		},
		Timeouts: Timeouts{ConnectSec: 2, ResponseSec: 10, HealthCheckSec: 1},
	}
}

func TestLoadExampleConfig(t *testing.T) {
	path := filepath.Join("..", "..", "config.example.json")
	cfg, err := Load(path)
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ShopID != "DL01" {
		t.Fatalf("shopId %q", cfg.ShopID)
	}
	limits := map[string]int64{}
	for _, r := range cfg.Routes {
		limits[r.Upstream] = r.MaxBodyBytes
	}
	if limits["payment"] != 0 || limits["print"] != 20<<20 || limits["media"] != 200<<20 {
		t.Errorf("body limits %v", limits)
	}
}

func TestValidateRouteLimits(t *testing.T) {
	for field, change := range map[string]func(*Route){
		"maxBodyBytes": func(r *Route) { r.MaxBodyBytes = -1 },
		"responseSec":  func(r *Route) { r.ResponseSec = -1 },
	} {
		c := validConfig()
		change(&c.Routes[0])
		if err := c.validate(); err == nil || !strings.Contains(err.Error(), field) {
			t.Errorf("%s: got %v", field, err)
		}
	}
}

func TestValidateUnknownService(t *testing.T) {
	c := validConfig()
	c.Routes[0].Upstream = "missing"
	err := c.applyDefaults()
	if err != nil {
		t.Fatal(err)
	}
	err = c.validate()
	if err == nil || !strings.Contains(err.Error(), "unknown service") {
		t.Fatalf("want unknown service error, got %v", err)
	}
}

func TestValidateBadURL(t *testing.T) {
	c := validConfig()
	c.Services["payment"] = "not-a-url"
	if err := c.applyDefaults(); err != nil {
		t.Fatal(err)
	}
	err := c.validate()
	if err == nil || !strings.Contains(err.Error(), "services.payment") {
		t.Fatalf("got %v", err)
	}
}

func TestValidateDuplicatePrefix(t *testing.T) {
	c := validConfig()
	c.Routes = append(c.Routes, c.Routes[0])
	if err := c.applyDefaults(); err != nil {
		t.Fatal(err)
	}
	err := c.validate()
	if err == nil || !strings.Contains(err.Error(), "duplicate") {
		t.Fatalf("got %v", err)
	}
}

func TestValidateMissingDeviceFile(t *testing.T) {
	c := validConfig()
	c.DeviceFile = ""
	if err := c.applyDefaults(); err != nil {
		t.Fatal(err)
	}
	err := c.validate()
	if err == nil || !strings.Contains(err.Error(), "deviceFile") {
		t.Fatalf("got %v", err)
	}
}

func TestValidateNonPositiveLimits(t *testing.T) {
	c := validConfig()
	c.Limits.PerDevicePerSec = -1
	err := c.validate()
	if err == nil || !strings.Contains(err.Error(), "perDevicePerSec") {
		t.Fatalf("got %v", err)
	}
}

func TestSortedRoutesLongestPrefix(t *testing.T) {
	c := validConfig()
	c.Routes = []Route{
		{Prefix: "/api/", Upstream: "payment", StripPrefix: true},
		{Prefix: "/api/payment/", Upstream: "payment", StripPrefix: true},
	}
	sorted := c.SortedRoutes()
	if sorted[0].Prefix != "/api/payment/" {
		t.Fatalf("order %v", sorted)
	}
}
