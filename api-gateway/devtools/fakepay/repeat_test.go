package fakepay

import (
	"net/http"
	"testing"
	"time"
)

func TestRepeatDiscount(t *testing.T) {
	offerSch := loadValidator(t, "pos.schema.json", "#/$defs/RepeatOffer")
	orderSch := loadValidator(t, "pos.schema.json", "#/$defs/Order")
	clk := newFakeClock(time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 1, clk.Now)
	openShiftForTest(env, "Lan", 500000)
	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	pin := manual["handover"].(map[string]any)["pin"].(string)
	offer := func() (int, map[string]any) {
		return env.postJSON("/pos/repeat-offers", "dev-pos", `{"code":"`+pin+`"}`)
	}
	order := func(code string) (int, map[string]any) {
		clk.Advance(time.Second)
		return env.postJSON("/pos/orders", "dev-pos",
			`{"packageId":"nhom-ban","people":2,"zaloPhone":null,"zaloConsent":false,"lang":"vi","method":"bank","repeatCode":"`+code+`"}`)
	}

	if st, _ := offer(); st != http.StatusNotFound {
		t.Fatalf("ticket not used yet: status %d", st)
	}
	env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+pin+`"}`)
	st, got := offer()
	if st != http.StatusOK || got["percentOff"] != 20.0 || got["prices"].(map[string]any)["hoc-sinh"] != 31000.0 {
		t.Fatalf("offer: status %d, %v", st, got)
	}
	validateDoc(t, offerSch, got)

	_, first := order(pin)
	st, second := order(pin)
	if st != http.StatusCreated || second["amountVnd"] != 79000.0 || second["discountVnd"] != 20000.0 {
		t.Fatalf("cheaper order: status %d, %v", st, second)
	}
	validateDoc(t, orderSch, second)
	if old := env.getJSON("/pos/orders/"+first["id"].(string), "dev-pos"); old["status"] != "cancelled" {
		t.Fatalf("the first order kept the discount: %v", old["status"])
	}
	clk.Advance(time.Minute)
	env.store.runDueAutoPays()
	if st, _ := offer(); st != http.StatusNotFound {
		t.Fatalf("spent discount: status %d", st)
	}
	paid := env.getJSON("/pos/orders/"+second["id"].(string), "dev-pos")
	cheap := paid["ticket"].(map[string]any)["pin"].(string)
	env.postJSON("/booth/tickets/redeem", "dev-booth-1", `{"code":"`+cheap+`"}`)
	if st, _ := order(cheap); st != http.StatusNotFound {
		t.Fatalf("a discounted ticket earned another discount: status %d", st)
	}
}
