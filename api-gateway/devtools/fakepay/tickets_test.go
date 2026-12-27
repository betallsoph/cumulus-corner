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

func TestReshoot(t *testing.T) {
	addonSch := loadValidator(t, "staff.schema.json", "#/$defs/AddonOrder")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 1, clk.Now)
	openShiftForTest(env, "Lan", 500000)
	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	pin := manual["handover"].(map[string]any)["pin"].(string)
	_, session := env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+pin+`"}`)
	sessionID := session["sessionId"].(string)
	order := func(item, sessionID string) (int, map[string]any) {
		return env.postJSON("/booth/addons", "dev-booth-1",
			`{"items":[{"id":"`+item+`","quantity":1}],"sessionId":"`+sessionID+`"}`)
	}

	if st, _ := order("reshoot_1", "session-99"); st != http.StatusNotFound {
		t.Fatalf("unknown session: status %d", st)
	}
	if st, _ := order("reshoot_1", ""); st != http.StatusBadRequest {
		t.Fatalf("no session: status %d", st)
	}
	_, first := order("reshoot_1", sessionID)
	if first["totalVnd"] != 15000.0 {
		t.Fatalf("one shot: %v", first)
	}
	st, second := order("reshoot_3", sessionID)
	if st != http.StatusCreated || second["totalVnd"] != 20000.0 || second["status"] != "awaiting_cash" {
		t.Fatalf("three shots: status %d, order %v", st, second)
	}
	validateDoc(t, addonSch, second)
	if got := env.getJSON("/booth/addons/"+first["id"].(string), "dev-booth-1"); got["status"] != "cancelled" {
		t.Fatalf("the unpaid order was not replaced: %v", got["status"])
	}
	if st, shown := env.postJSON("/staff/addons/"+second["id"].(string)+"/show-qr", "dev-staff", ""); st != http.StatusOK {
		t.Fatalf("show qr: status %d, order %v", st, shown)
	}
	clk.Advance(time.Minute)
	env.store.runDueAutoPays()
	paid := env.getJSON("/booth/addons/"+second["id"].(string), "dev-booth-1")
	validateDoc(t, addonSch, paid)
	if paid["status"] != "paid" || paid["printState"] != "none" {
		t.Fatalf("paid reshoot: %v", paid)
	}
	if st, _ := order("reshoot_1", sessionID); st != http.StatusConflict {
		t.Fatalf("second reshoot: status %d", st)
	}
}

func TestComeBackAfterPayingForAReshoot(t *testing.T) {
	sessionSch := loadValidator(t, "booth.schema.json", "#/$defs/RedeemedTicket")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "Lan", 500000)
	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	pin := manual["handover"].(map[string]any)["pin"].(string)
	redeem := func(booth string) (int, map[string]any) {
		return env.postJSON("/booth/tickets/redeem", booth, `{"code":"`+pin+`"}`)
	}
	_, session := redeem("dev-booth-1")
	order := func(item string) string {
		st, made := env.postJSON("/booth/addons", "dev-booth-1",
			`{"items":[{"id":"`+item+`","quantity":1}],"sessionId":"`+session["sessionId"].(string)+`"}`)
		if st != http.StatusCreated {
			t.Fatalf("order %s: status %d, %v", item, st, made)
		}
		return "/staff/addons/" + made["id"].(string)
	}
	comeBack := func(shots float64) {
		t.Helper()
		st, back := redeem("dev-booth-1")
		if st != http.StatusOK {
			t.Fatalf("come back: status %d, %v", st, back)
		}
		validateDoc(t, sessionSch, back)
		resume, _ := back["resume"].(map[string]any)
		if back["sessionId"] != session["sessionId"] || resume["reshootShots"] != shots {
			t.Fatalf("come back with %v shots: %v", shots, back)
		}
	}

	first := order("reshoot_1")
	if st, _ := redeem("dev-booth-1"); st != http.StatusConflict {
		t.Fatalf("back before the money: status %d", st)
	}
	env.postJSON(first+"/cancel", "dev-staff", `{"reason":"Khách đổi ý"}`)
	comeBack(0)

	second := order("reshoot_3")
	env.postJSON(second+"/confirm-cash", "dev-staff", "")
	clk.Advance(time.Hour)
	comeBack(3)
	comeBack(3)
	clk.Advance(redeemResend)
	if st, _ := redeem("dev-booth-1"); st != http.StatusNotFound {
		t.Fatalf("code after coming back: status %d", st)
	}
}

func TestReopenTicket(t *testing.T) {
	handoverSch := loadValidator(t, "staff.schema.json", "#/$defs/OrderHandoverResponse")
	sessionSch := loadValidator(t, "booth.schema.json", "#/$defs/BoothSession")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "Lan", 500000)
	_, sold := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	handover, _ := sold["handover"].(map[string]any)
	id, _ := handover["orderId"].(string)
	pin, _ := handover["pin"].(string)
	redeem := func(code string) (int, map[string]any) {
		return env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+code+`"}`)
	}
	reopen := func() (int, map[string]any) {
		return env.postJSON("/staff/orders/"+id+"/reopen-ticket", "dev-staff", `{"note":"Buồng 1 hư"}`)
	}

	if st, _ := reopen(); st != http.StatusConflict {
		t.Fatalf("reopen before use: status %d", st)
	}
	_, first := redeem(pin)
	session := func() map[string]any {
		got := env.getJSON("/booth/sessions/"+first["sessionId"].(string), "dev-booth-1")
		validateDoc(t, sessionSch, got)
		return got
	}
	if got := session(); got["reopenedAt"] != nil {
		t.Fatalf("live session: %v", got)
	}
	st, again := reopen()
	if st != http.StatusOK {
		t.Fatalf("reopen: status %d: %v", st, again)
	}
	validateDoc(t, handoverSch, again)
	if got := session(); got["reopenedAt"] == nil {
		t.Fatalf("session after the ticket was opened again: %v", got)
	}
	fresh, _ := again["handover"].(map[string]any)["pin"].(string)
	if st, _ := redeem(pin); st != http.StatusNotFound {
		t.Fatalf("old code: status %d", st)
	}
	st, second := redeem(fresh)
	if st != http.StatusOK || second["sessionId"] == first["sessionId"] {
		t.Fatalf("new code: status %d, sessions %v and %v", st, first["sessionId"], second["sessionId"])
	}
	clk.Advance(24 * time.Hour)
	if st, _ := reopen(); st != http.StatusConflict {
		t.Fatalf("reopen the day after: status %d", st)
	}
}
