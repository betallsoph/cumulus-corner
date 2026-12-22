package fakepay

import (
	"net/http"
	"testing"
	"time"
)

func TestRedeemTicket(t *testing.T) {
	sessionSch := loadValidator(t, "booth.schema.json", "#/$defs/RedeemedTicket")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "Lan", 500000)
	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	handover, _ := manual["handover"].(map[string]any)
	pin, _ := handover["pin"].(string)
	redeem := func(booth, code string) (int, map[string]any) {
		return env.postJSON("/booth/tickets/redeem", booth, `{"code":"`+code+`"}`)
	}

	st, session := redeem("dev-booth-1", pin)
	if st != http.StatusOK {
		t.Fatalf("redeem status %d: %v", st, session)
	}
	validateDoc(t, sessionSch, session)

	st, again := redeem("dev-booth-1", pin)
	if st != http.StatusOK || again["sessionId"] != session["sessionId"] {
		t.Fatalf("resend from the same booth: status %d, session %v", st, again)
	}
	clk.Advance(redeemResend)
	if st, _ := redeem("dev-booth-1", pin); st != http.StatusNotFound {
		t.Fatalf("used code after the resend window: status %d", st)
	}
}

func TestRedeemLocksBoothAfterWrongCodes(t *testing.T) {
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	redeem := func() int {
		st, _ := env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"000000"}`)
		return st
	}
	for i := 1; i < redeemMaxTry; i++ {
		if st := redeem(); st != http.StatusNotFound {
			t.Fatalf("wrong code %d: status %d", i, st)
		}
	}
	if st := redeem(); st != http.StatusTooManyRequests {
		t.Fatalf("last wrong code: status %d", st)
	}
	clk.Advance(redeemLockFor)
	if st := redeem(); st != http.StatusNotFound {
		t.Fatalf("after the lock: status %d", st)
	}
}
