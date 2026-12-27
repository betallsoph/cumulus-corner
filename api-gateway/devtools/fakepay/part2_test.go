package fakepay

import (
	"context"
	"fmt"
	"net/http"
	"testing"
	"time"
)

func openShiftForTest(e *apiEnv, name string, opening int) {
	e.t.Helper()
	st, _ := e.postJSON("/staff/shift/open", "dev-staff", fmt.Sprintf(
		`{"staffName":%q,"openingAmountVnd":%d}`, name, opening,
	))
	if st != http.StatusCreated && st != http.StatusConflict {
		e.t.Fatalf("open shift status %d", st)
	}
}

func closeShiftForTest(e *apiEnv, counted int) map[string]any {
	e.t.Helper()
	st, res := e.postJSON("/staff/shift/close", "dev-staff", fmt.Sprintf(
		`{"countedAmountVnd":%d,"note":null}`, counted,
	))
	if st != http.StatusOK {
		e.t.Fatalf("close shift status %d", st)
	}
	return res
}

func TestShiftOpenCloseEdges(t *testing.T) {
	shiftSch := loadValidator(t, "staff.schema.json", "#/$defs/Shift")
	shiftStateSch := loadValidator(t, "staff.schema.json", "#/$defs/ShiftState")
	closeSch := loadValidator(t, "staff.schema.json", "#/$defs/ShiftCloseResult")
	alertSch := loadValidator(t, "staff.schema.json", "#/$defs/DiscrepancyAlert")

	start := time.Date(2025, 6, 1, 8, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)
	env := newAPIEnv(t, 8, clk.Now)

	state := env.getJSON("/staff/shift", "dev-staff")
	validateDoc(t, shiftStateSch, state)
	if state["shift"] != nil {
		t.Fatal("expected no open shift")
	}

	st, shift := env.postJSON("/staff/shift/open", "dev-staff", `{"staffName":"Lan","openingAmountVnd":500000}`)
	if st != http.StatusCreated {
		t.Fatalf("open shift status %d", st)
	}
	validateDoc(t, shiftSch, shift)

	st2, _ := env.postJSON("/staff/shift/open", "dev-staff", `{"staffName":"Other","openingAmountVnd":1}`)
	if st2 != http.StatusConflict {
		t.Fatalf("expected shift_already_open, got %d", st2)
	}

	closeRes := closeShiftForTest(env, 500000)
	validateDoc(t, closeSch, closeRes)
	if closeRes["level"] != "match" {
		t.Fatalf("level %v want match", closeRes["level"])
	}
	if closeRes["alert"] != nil {
		t.Fatal("expected no alert on match")
	}

	openShiftForTest(env, "Mai", 500000)
	small := closeShiftForTest(env, 509999)
	if small["level"] != "small" {
		t.Fatalf("small level %v", small["level"])
	}
	if small["alert"] != nil {
		t.Fatal("small difference should not create close alert")
	}

	openShiftForTest(env, "Mai", 509999)
	alertOver := closeShiftForTest(env, 519999)
	if alertOver["level"] != "alert" {
		t.Fatalf("alert +10k level %v", alertOver["level"])
	}
	alert, _ := alertOver["alert"].(map[string]any)
	if alert == nil {
		t.Fatal("missing alert")
	}
	validateDoc(t, alertSch, alert)
	recipients, _ := alert["recipients"].([]any)
	if len(recipients) != 2 {
		t.Fatalf("recipients %v", recipients)
	}

	openShiftForTest(env, "Mai", 519999)
	alertUnder := closeShiftForTest(env, 509999)
	if alertUnder["level"] != "alert" {
		t.Fatalf("alert -10k level %v", alertUnder["level"])
	}
	if int(alertUnder["differenceVnd"].(float64)) != -10000 {
		t.Fatalf("difference %v", alertUnder["differenceVnd"])
	}
}

func TestNoOpenShiftBlocksCash(t *testing.T) {
	clk := newFakeClock(time.Date(2025, 6, 1, 9, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	cash := env.createPOSOrder("dev-pos", "cash")
	st, body := env.postJSON("/staff/orders/"+cash["id"].(string)+"/confirm-cash", "dev-staff", "")
	if st != http.StatusConflict {
		t.Fatalf("confirm cash status %d", st)
	}
	errObj := body["error"].(map[string]any)
	if errObj["code"] != "no_open_shift" {
		t.Fatalf("code %v", errObj["code"])
	}
	st2, _ := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":1,"note":"walk-in"}`)
	if st2 != http.StatusConflict {
		t.Fatalf("manual ticket status %d", st2)
	}
}

func TestShiftHandoverSmallRecorded(t *testing.T) {
	clk := newFakeClock(time.Date(2025, 6, 2, 12, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "A", 100000)
	closeShiftForTest(env, 100000)
	st, opened := env.postJSON("/staff/shift/open", "dev-staff", `{"staffName":"B","openingAmountVnd":105000}`)
	if st != http.StatusCreated || opened == nil {
		t.Fatalf("open shift B status %d", st)
	}
	shiftID := opened["id"].(string)
	diff, ok := env.store.RecordedHandoverDiff(shiftID)
	if !ok || diff != 5000 {
		t.Fatalf("recorded handover diff %d ok=%v want 5000", diff, ok)
	}
	alerts := env.getJSON("/staff/alerts?day=2025-06-02", "dev-staff")
	if len(alerts["alerts"].([]any)) != 0 {
		t.Fatalf("small handover must not create alerts: %v", alerts["alerts"])
	}
}

func TestShiftHandoverAlert(t *testing.T) {
	alertSch := loadValidator(t, "staff.schema.json", "#/$defs/DiscrepancyAlert")
	clk := newFakeClock(time.Date(2025, 6, 2, 8, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "A", 100000)
	closeShiftForTest(env, 100000)
	openShiftForTest(env, "B", 110000)
	alerts := env.getJSON("/staff/alerts?day=2025-06-02", "dev-staff")
	list := alerts["alerts"].([]any)
	if len(list) == 0 {
		t.Fatal("expected handover alert")
	}
	handover := list[0].(map[string]any)
	if handover["type"] != "handover" {
		t.Fatalf("type %v", handover["type"])
	}
	validateDoc(t, alertSch, handover)
}

func TestAddonCashQrBooth(t *testing.T) {
	addonSch := loadValidator(t, "staff.schema.json", "#/$defs/AddonOrder")
	addonCatSch := loadValidator(t, "addon.schema.json", "#/$defs/AddonCatalog")
	clk := newFakeClock(time.Date(2025, 6, 3, 10, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 1, clk.Now)
	st := env.store.settings
	st.AddonAutoPaySeconds = 1
	st.BoothDevices["dev-booth-2"] = 2
	env.store.SetSettings(st)

	cat := env.getJSON("/booth/catalog", "dev-booth-1")
	validateDoc(t, addonCatSch, cat)

	stCreate, cashOrder := env.postJSON("/booth/addons", "dev-booth-1",
		`{"items":[{"id":"extra_print","quantity":1}]}`)
	if stCreate != http.StatusCreated {
		t.Fatalf("create cash addon %d", stCreate)
	}
	validateDoc(t, addonSch, cashOrder)
	if int(cashOrder["boothNumber"].(float64)) != 1 {
		t.Fatalf("booth %v", cashOrder["boothNumber"])
	}
	if int(cashOrder["totalVnd"].(float64)) != 15000 {
		t.Fatalf("total %v", cashOrder["totalVnd"])
	}

	st403, _ := env.postJSON("/booth/addons", "unknown-booth", `{"items":[{"id":"extra_print","quantity":1}]}`)
	if st403 != http.StatusForbidden {
		t.Fatalf("unknown booth post %d", st403)
	}
	reqCat, _ := http.NewRequest(http.MethodGet, env.url("/booth/catalog"), nil)
	reqCat.Header = gatewayHeaders("unknown-booth", "DL01")
	respCat, err := env.client.Do(reqCat)
	if err != nil {
		t.Fatal(err)
	}
	respCat.Body.Close()
	if respCat.StatusCode != http.StatusForbidden {
		t.Fatalf("unknown booth catalog %d", respCat.StatusCode)
	}
	reqUnk, _ := http.NewRequest(http.MethodGet, env.url("/booth/addons/addon-1"), nil)
	reqUnk.Header = gatewayHeaders("unknown-booth", "DL01")
	respUnk, err := env.client.Do(reqUnk)
	if err != nil {
		t.Fatal(err)
	}
	respUnk.Body.Close()
	if respUnk.StatusCode != http.StatusForbidden {
		t.Fatalf("unknown booth get addon %d", respUnk.StatusCode)
	}

	req, _ := http.NewRequest(http.MethodGet, env.url("/booth/addons/"+cashOrder["id"].(string)), nil)
	req.Header = gatewayHeaders("dev-booth-2", "DL01")
	resp, err := env.client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("other booth get status %d", resp.StatusCode)
	}

	_, qrOrder := env.postJSON("/booth/addons", "dev-booth-1",
		`{"items":[{"id":"digital_upgrade","quantity":1}]}`)
	stShow, shown := env.postJSON("/staff/addons/"+qrOrder["id"].(string)+"/show-qr", "dev-staff", "")
	if stShow != http.StatusOK || shown["status"] != "awaiting_payment" || shown["bank"] == nil {
		t.Fatalf("show qr %d %v", stShow, shown)
	}
	validateDoc(t, addonSch, shown)
	clk.Advance(1500 * time.Millisecond)
	env.store.runDueAutoPays()
	paid := env.getJSON("/booth/addons/"+qrOrder["id"].(string), "dev-booth-1")
	if paid["status"] != "paid" {
		t.Fatalf("qr status %v", paid["status"])
	}
	if paid["digitalUnlocked"] != true {
		t.Fatal("expected digital unlocked")
	}

	stNo, body := env.postJSON("/staff/addons/"+cashOrder["id"].(string)+"/confirm-cash", "dev-staff", "")
	if stNo != http.StatusConflict || body["error"].(map[string]any)["code"] != "no_open_shift" {
		t.Fatalf("expected no_open_shift, got %d %v", stNo, body)
	}

	openShiftForTest(env, "Lan", 0)
	stConf, confirmed := env.postJSON("/staff/addons/"+cashOrder["id"].(string)+"/confirm-cash", "dev-staff", "")
	if stConf != http.StatusOK {
		t.Fatalf("confirm addon %d %v", stConf, confirmed)
	}
	if confirmed["status"] != "paid" || confirmed["printState"] != "waiting_to_print" {
		t.Fatalf("confirmed %v", confirmed)
	}
}

func TestAddonCancelAndLiveEvents(t *testing.T) {
	shiftStateSch := loadValidator(t, "staff.schema.json", "#/$defs/ShiftState")
	addonSch := loadValidator(t, "staff.schema.json", "#/$defs/AddonOrder")
	alertSch := loadValidator(t, "staff.schema.json", "#/$defs/DiscrepancyAlert")

	clk := newFakeClock(time.Date(2025, 6, 4, 11, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)

	resp, sr := env.openSSE("/staff/events", "dev-staff")
	defer resp.Body.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if _, err := sr.waitForEvent(ctx, "status"); err != nil {
		t.Fatal(err)
	}
	shiftEvt, err := sr.waitForEvent(ctx, "shift")
	if err != nil {
		t.Fatal(err)
	}
	validateDoc(t, shiftStateSch, shiftEvt)

	openShiftForTest(env, "Lan", 100000)
	shift2, err := sr.waitForEvent(ctx, "shift")
	if err != nil {
		t.Fatalf("shift open event: %v", err)
	}
	if shift2["shift"] == nil {
		t.Fatal("expected shift in event")
	}

	_, addon := env.postJSON("/booth/addons", "dev-booth-1",
		`{"items":[{"id":"extra_print","quantity":2}]}`)
	addonEvt, err := sr.waitForEvent(ctx, "addon")
	if err != nil {
		t.Fatalf("addon event: %v", err)
	}
	validateDoc(t, addonSch, addonEvt)

	st, cancelled := env.postJSON("/staff/addons/"+addon["id"].(string)+"/cancel", "dev-staff", `{"reason":"customer left"}`)
	if st != http.StatusOK {
		t.Fatalf("cancel %d", st)
	}
	if cancelled["status"] != "cancelled" {
		t.Fatalf("status %v", cancelled["status"])
	}

	closeShiftForTest(env, 100000)
	openShiftForTest(env, "Lan2", 0)
	closeRes := closeShiftForTest(env, 20000)
	if closeRes["level"] != "alert" {
		t.Fatalf("level %v", closeRes["level"])
	}
	alertEvt, err := sr.waitForEvent(ctx, "alert")
	if err != nil {
		t.Fatalf("alert event: %v", err)
	}
	validateDoc(t, alertSch, alertEvt)
}

func TestExpectedCashWithEntries(t *testing.T) {
	const opening = 100000
	const pkgPrice = 39000
	const addonPrice = 15000
	wantExpected := opening + pkgPrice + pkgPrice + addonPrice

	clk := newFakeClock(time.Date(2025, 6, 5, 9, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "Lan", opening)
	cash := env.createPOSOrder("dev-pos", "cash")
	if int(cash["amountVnd"].(float64)) != pkgPrice {
		t.Fatalf("cash order amount %v", cash["amountVnd"])
	}
	_, _ = env.postJSON("/staff/orders/"+cash["id"].(string)+"/confirm-cash", "dev-staff", "")
	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":1,"note":"walk-in"}`)
	if int(manual["order"].(map[string]any)["amountVnd"].(float64)) != pkgPrice {
		t.Fatalf("manual amount %v", manual["order"])
	}
	_, addon := env.postJSON("/booth/addons", "dev-booth-1",
		`{"items":[{"id":"extra_print","quantity":1}]}`)
	_, _ = env.postJSON("/staff/addons/"+addon["id"].(string)+"/confirm-cash", "dev-staff", "")

	closeRes := closeShiftForTest(env, wantExpected)
	expected := int(closeRes["expectedAmountVnd"].(float64))
	if expected != wantExpected {
		t.Fatalf("expected %d got %d", wantExpected, expected)
	}
	entries := closeRes["entries"].([]any)
	if len(entries) != 3 {
		t.Fatalf("entries %d", len(entries))
	}
}

func TestClosedShiftCannotBeEdited(t *testing.T) {
	clk := newFakeClock(time.Date(2025, 6, 6, 9, 0, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	openShiftForTest(env, "Lan", 50000)
	cash := env.createPOSOrder("dev-pos", "cash")
	_, _ = env.postJSON("/staff/orders/"+cash["id"].(string)+"/confirm-cash", "dev-staff", "")

	env.store.mu.Lock()
	sh := env.store.openShiftLocked()
	if sh == nil {
		env.store.mu.Unlock()
		t.Fatal("expected open shift")
	}
	closedID := sh.id
	entriesBefore := len(sh.entries)
	env.store.mu.Unlock()

	closeShiftForTest(env, 50000+int(cash["amountVnd"].(float64)))

	env.store.mu.Lock()
	var closed *shiftRecord
	for _, sh := range env.store.shifts {
		if sh.id == closedID {
			closed = sh
			break
		}
	}
	if closed == nil || closed.status != "closed" {
		env.store.mu.Unlock()
		t.Fatal("shift not closed")
	}
	env.store.addCashEntryLocked(closed, 39000, "manual_ticket", "bogus")
	if len(closed.entries) != entriesBefore {
		env.store.mu.Unlock()
		t.Fatal("closed shift cash entries must not change")
	}
	env.store.mu.Unlock()

	st, _ := env.postJSON("/staff/shift/close", "dev-staff", `{"countedAmountVnd":0,"note":null}`)
	if st != http.StatusConflict {
		t.Fatalf("re-close status %d", st)
	}
}
