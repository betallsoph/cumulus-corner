package fakepay

import (
	"context"
	"net/http"
	"sync"
	"testing"
	"time"
)

type fakeClock struct {
	mu sync.Mutex
	t  time.Time
}

func newFakeClock(start time.Time) *fakeClock {
	return &fakeClock{t: start}
}

func (c *fakeClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.t
}

func (c *fakeClock) Advance(d time.Duration) {
	c.mu.Lock()
	c.t = c.t.Add(d)
	c.mu.Unlock()
}

func TestPollDeviceOfflineOnTransitionOnly(t *testing.T) {
	start := time.Date(2025, 6, 1, 10, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)

	env := newAPIEnv(t, 99)
	env.store.SetNowFunc(clk.Now)

	staffResp, staffSR := env.openSSE("/staff/events", "dev-staff")
	defer staffResp.Body.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := staffSR.waitForEvent(ctx, "status"); err != nil {
		t.Fatalf("status: %v", err)
	}

	body := `{"screen":"idle","lang":"vi","orderId":null,"build":"test-build","at":"` + start.Format(time.RFC3339) + `"}`
	if status, _ := env.postJSON("/pos/device/heartbeat", "ipad-off", body); status != http.StatusNoContent {
		t.Fatalf("heartbeat status %d", status)
	}
	ctxDev, cancelDev := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancelDev()
	if _, err := staffSR.waitForEvent(ctxDev, "device"); err != nil {
		t.Fatalf("initial device event: %v", err)
	}

	clk.Advance(10 * time.Second)
	env.store.pollDeviceOffline()
	ctxNone, cancelNone := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancelNone()
	if _, err := staffSR.waitForEvent(ctxNone, "device"); err == nil {
		t.Fatal("expected no device event while still within heartbeat window")
	}

	clk.Advance(6 * time.Second)
	env.store.pollDeviceOffline()
	ctxOff, cancelOff := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancelOff()
	evt, err := staffSR.waitForEvent(ctxOff, "device")
	if err != nil {
		t.Fatalf("offline device event: %v", err)
	}
	if evt["id"] != "ipad-off" {
		t.Fatalf("device id %v", evt["id"])
	}
	if online, _ := evt["online"].(bool); online {
		t.Fatalf("expected online false, got %v", evt["online"])
	}

	env.store.pollDeviceOffline()
	ctxStill, cancelStill := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancelStill()
	if _, err := staffSR.waitForEvent(ctxStill, "device"); err == nil {
		t.Fatal("expected no repeat device event while staying offline")
	}
}
