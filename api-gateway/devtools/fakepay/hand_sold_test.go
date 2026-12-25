package fakepay

import (
	"net/http"
	"testing"
	"time"
)

func TestHandSoldTransfer(t *testing.T) {
	answerSch := loadValidator(t, "staff.schema.json", "#/$defs/ManualTicketResponse")
	orderSch := loadValidator(t, "staff.schema.json", "#/$defs/StaffOrder")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 1, clk.Now)
	sell := func(extra string) (int, map[string]any) {
		return env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null`+extra+`}`)
	}
	payAll := func() {
		// The order joins the waiting list in its own goroutine.
		deadline := time.Now().Add(2 * time.Second)
		for {
			env.store.mu.Lock()
			waiting := len(env.store.pendingAutoPay)
			env.store.mu.Unlock()
			if waiting > 0 || time.Now().After(deadline) {
				break
			}
			time.Sleep(time.Millisecond)
		}
		clk.Advance(time.Minute)
		env.store.runDueAutoPays()
	}

	// Cash needs a shift, a transfer does not.
	if st, _ := sell(""); st != http.StatusConflict {
		t.Fatalf("cash without a shift: status %d", st)
	}
	st, answer := sell(`,"method":"bank"`)
	if st != http.StatusCreated || answer["handover"] != nil {
		t.Fatalf("transfer: status %d, %v", st, answer)
	}
	validateDoc(t, answerSch, answer)
	order := answer["order"].(map[string]any)
	id := order["id"].(string)
	bank, _ := order["bank"].(map[string]any)
	if order["status"] != "awaiting_payment" || bank["transferNote"] != order["code"].(string)+" Cumulus" {
		t.Fatalf("order: %v", order)
	}
	if st, _ := env.postJSON("/staff/orders/"+id+"/reveal-pin", "dev-staff", ""); st != http.StatusConflict {
		t.Fatalf("code before the money: status %d", st)
	}
	payAll()
	paid := env.getJSON("/staff/orders/"+id, "dev-staff")
	validateDoc(t, orderSch, paid)
	if paid["status"] != "paid" || paid["bank"] != nil || len(paid["payments"].([]any)) != 1 {
		t.Fatalf("after the money: %v", paid)
	}
	st, code := env.postJSON("/staff/orders/"+id+"/reveal-pin", "dev-staff", "")
	if st != http.StatusOK {
		t.Fatalf("reveal: status %d", st)
	}
	env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+code["pin"].(string)+`"}`)

	// Cancelled orders stay cancelled: no money comes for them here.
	_, second := sell(`,"method":"bank","repeatCode":"` + code["pin"].(string) + `"`)
	cheap := second["order"].(map[string]any)
	if cheap["amountVnd"] != 31000.0 || cheap["discountVnd"] != 8000.0 {
		t.Fatalf("with an old code: %v", second)
	}
	env.postJSON("/staff/orders/"+cheap["id"].(string)+"/cancel", "dev-staff", `{"note":"x"}`)
	payAll()
	gone := env.getJSON("/staff/orders/"+cheap["id"].(string), "dev-staff")
	if gone["status"] != "cancelled" || gone["ticket"] != nil || gone["bank"] != nil {
		t.Fatalf("cancelled order: %v", gone)
	}

	for body, want := range map[string]int{
		`,"method":"card"`:                       http.StatusBadRequest,
		`,"method":null`:                         http.StatusBadRequest,
		`,"method":"bank","repeatCode":"12"`:     http.StatusBadRequest,
		`,"method":"bank","repeatCode":"000000"`: http.StatusNotFound,
		`,"packageId":"nope","method":"bank"`:    http.StatusBadRequest,
	} {
		if st, got := sell(body); st != want {
			t.Fatalf("%s: status %d, %v", body, st, got)
		}
	}
	env.store.bankOnline = false
	if st, _ := sell(`,"method":"bank"`); st != http.StatusServiceUnavailable {
		t.Fatalf("bank off: status %d", st)
	}
}

func TestHandSoldCashTakesTheDiscount(t *testing.T) {
	answerSch := loadValidator(t, "staff.schema.json", "#/$defs/OrderHandoverResponse")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 1, clk.Now)
	openShiftForTest(env, "Lan", 0)
	sell := func(extra string) (int, map[string]any) {
		return env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null`+extra+`}`)
	}
	_, first := sell(`,"method":"cash"`)
	validateDoc(t, answerSch, first)
	if payments := first["order"].(map[string]any)["payments"].([]any); len(payments) != 0 {
		t.Fatalf("cash is not a bank payment: %v", payments)
	}
	pin := first["handover"].(map[string]any)["pin"].(string)
	env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+pin+`"}`)
	st, offer := env.postJSON("/staff/repeat-offers", "dev-staff", `{"code":"`+pin+`"}`)
	if st != http.StatusOK || offer["prices"].(map[string]any)["hoc-sinh"] != 31000.0 {
		t.Fatalf("offer: status %d, %v", st, offer)
	}
	if st, _ := sell(`,"repeatCode":"` + pin + `"`); st != http.StatusCreated {
		t.Fatalf("cheaper ticket: status %d", st)
	}
	if st, _ := sell(`,"repeatCode":"` + pin + `"`); st != http.StatusNotFound {
		t.Fatalf("spent discount: status %d", st)
	}
	if got := env.getJSON("/staff/shift", "dev-staff")["cashCollectedVnd"]; got != 70000.0 {
		t.Fatalf("drawer: %v", got)
	}
}
