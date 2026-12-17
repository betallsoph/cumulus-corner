package limit

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
)

func TestPerDeviceLimit(t *testing.T) {
	cfg := config.Limits{
		PerDevicePerSec: 5, PerDeviceBurst: 5,
		PerIPPerSec: 100, PerIPBurst: 100,
		RevealPinPerMin: 100, IdleLimiterDropMin: 10,
	}
	s := NewStore(cfg)
	req := httptest.NewRequest(http.MethodGet, "/api/payment/pos/status", nil)
	ok := 0
	for i := 0; i < 10; i++ {
		allow, _ := s.Allow(req, "dev-1", true)
		if allow {
			ok++
		}
	}
	if ok > 5 {
		t.Fatalf("burst allowed %d", ok)
	}
}

func TestRevealPinRouteLimit(t *testing.T) {
	cfg := config.Limits{
		PerDevicePerSec: 1000, PerDeviceBurst: 1000,
		PerIPPerSec: 1000, PerIPBurst: 1000,
		RevealPinPerMin: 2, IdleLimiterDropMin: 10,
	}
	s := NewStore(cfg)
	req := httptest.NewRequest(http.MethodPost, "/api/payment/staff/orders/x/reveal-pin", nil)
	ok := 0
	for i := 0; i < 3; i++ {
		if allow, _ := s.Allow(req, "dev-1", true); allow {
			ok++
		}
	}
	if ok != 2 {
		t.Fatalf("wanted 2 reveal-pin allows, got %d", ok)
	}
	if allow, ra := s.Allow(req, "dev-1", true); allow || ra < 1 {
		t.Fatalf("fourth allow=%v retry=%d", allow, ra)
	}
}

func TestIdleReap(t *testing.T) {
	cfg := config.Limits{
		PerDevicePerSec: 1, PerDeviceBurst: 1,
		PerIPPerSec: 1, PerIPBurst: 1,
		RevealPinPerMin: 1, IdleLimiterDropMin: 1,
	}
	s := NewStore(cfg)
	now := time.Now()
	s.SetClock(func() time.Time { return now })
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	s.Allow(req, "dev", true)
	now = now.Add(2 * time.Minute)
	s.reap()
	// new entry after reap should allow immediately again
	if allow, _ := s.Allow(req, "dev", true); !allow {
		t.Fatal("expected allow after reap")
	}
}
