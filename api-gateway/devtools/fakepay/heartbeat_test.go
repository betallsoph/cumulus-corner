package fakepay

import (
	"context"
	"net/http"
	"testing"
	"time"
)

func TestRecordHeartbeatBroadcastsOnMeaningfulChange(t *testing.T) {
	start := time.Date(2025, 6, 1, 10, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)
	env := newAPIEnv(t, 1, clk.Now)
	staffResp, staffSR := env.openSSE("/staff/events", "dev-staff")
	defer staffResp.Body.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := staffSR.waitForEvent(ctx, "status"); err != nil {
		t.Fatalf("status: %v", err)
	}

	body := `{"screen":"idle","lang":"vi","orderId":null,"build":"test-build","at":"` + start.Format(time.RFC3339) + `"}`
	status, _ := env.postJSON("/pos/device/heartbeat", "ipad-hb", body)
	if status != http.StatusNoContent {
		t.Fatalf("heartbeat status %d", status)
	}

	ctxDev, cancelDev := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancelDev()
	devEvt, err := staffSR.waitForEvent(ctxDev, "device")
	if err != nil {
		t.Fatalf("expected device event on create: %v", err)
	}
	if devEvt["id"] != "ipad-hb" {
		t.Fatalf("device id %v", devEvt["id"])
	}
}

func TestRecordHeartbeatSkipsWhenOnlyTimeChanges(t *testing.T) {
	start := time.Date(2025, 6, 1, 10, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)
	env := newAPIEnv(t, 1, clk.Now)
	staffResp, staffSR := env.openSSE("/staff/events", "dev-staff")
	defer staffResp.Body.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := staffSR.waitForEvent(ctx, "status"); err != nil {
		t.Fatalf("status: %v", err)
	}

	body := `{"screen":"pay","lang":"vi","orderId":"ord-1","build":"b1","at":"` + start.Format(time.RFC3339) + `"}`
	if status, _ := env.postJSON("/pos/device/heartbeat", "ipad-skip", body); status != http.StatusNoContent {
		t.Fatalf("first heartbeat %d", status)
	}
	ctxDev, cancelDev := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancelDev()
	if _, err := staffSR.waitForEvent(ctxDev, "device"); err != nil {
		t.Fatalf("first device event: %v", err)
	}

	clk.Advance(5 * time.Second)
	body2 := `{"screen":"pay","lang":"vi","orderId":"ord-1","build":"b1","at":"` + clk.Now().Format(time.RFC3339) + `"}`
	if status, _ := env.postJSON("/pos/device/heartbeat", "ipad-skip", body2); status != http.StatusNoContent {
		t.Fatalf("second heartbeat %d", status)
	}
	ctxNone, cancelNone := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancelNone()
	if _, err := staffSR.waitForEvent(ctxNone, "device"); err == nil {
		t.Fatal("expected no device event when only lastSeenAt changes")
	}
}
