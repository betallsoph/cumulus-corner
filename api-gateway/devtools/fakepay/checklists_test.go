package fakepay

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"
)

// The flow of the opening list is checked by the contract test of the payment service, which also runs
// against this server. Here: what that test cannot reach over HTTP.

func (e *apiEnv) checklist(kind string) map[string]any {
	e.t.Helper()
	list := e.getJSON("/staff/checklists/"+kind, "dev-staff")
	validateDoc(e.t, loadValidator(e.t, "staff.schema.json", "#/$defs/Checklist"), list)
	return list
}

func (e *apiEnv) changeChecklist(path, body string, wantStatus int) map[string]any {
	e.t.Helper()
	status, res := e.postJSON("/staff/checklists/"+path, "dev-staff", body)
	if status != wantStatus {
		e.t.Fatalf("%s %s: status %d want %d (%v)", path, body, status, wantStatus, res)
	}
	return res
}

func itemOf(t *testing.T, list map[string]any, key string) map[string]any {
	t.Helper()
	for _, it := range list["items"].([]any) {
		if item := it.(map[string]any); item["key"] == key {
			return item
		}
	}
	t.Fatalf("no %q on the list", key)
	return nil
}

func keysIn(list map[string]any, state string) []string {
	keys := []string{}
	for _, it := range list["items"].([]any) {
		if item := it.(map[string]any); state == "" || item["state"] == state {
			keys = append(keys, item["key"].(string))
		}
	}
	return keys
}

func TestClosingChecklistFollowsTheEvening(t *testing.T) {
	// 20:50 at the shop.
	clk := newFakeClock(time.Date(2025, 6, 1, 13, 50, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	today := env.getJSON("/staff/checklists", "dev-staff")
	validateDoc(t, loadValidator(t, "staff.schema.json", "#/$defs/ChecklistsToday"), today)
	if today["opensAt"] != "2025-06-01T02:00:00Z" || today["closingDueAt"] != "2025-06-01T13:45:00Z" || today["closesAt"] != "2025-06-01T14:00:00Z" {
		t.Fatalf("times %v", today)
	}

	openShiftForTest(env, "Lan", 500000)
	_, sold := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":2,"note":null}`)
	pin := sold["handover"].(map[string]any)["pin"].(string)
	if status, _ := env.postJSON("/booth/tickets/redeem", "dev-booth-1", fmt.Sprintf(`{"code":%q}`, pin)); status != http.StatusOK {
		t.Fatalf("redeem status %d", status)
	}
	waiting := env.createPOSOrder("dev-pos", "cash")
	list := env.checklist("closing")
	want := []string{
		"ticket_sales", "booth_empty:1", "orders_waiting", "prints_waiting", "photos_sent", "drawer_closed",
		"clean_booth:1", "switch_off",
	}
	if got := keysIn(list, ""); !slices.Equal(got, want) {
		t.Fatalf("items %v", got)
	}
	if got := keysIn(list, "waiting"); !slices.Equal(got, []string{"booth_empty:1", "orders_waiting"}) {
		t.Fatalf("waiting %v", got)
	}
	if itemOf(t, list, "drawer_closed")["reason"] != "shift_still_open" {
		t.Fatalf("drawer %v", itemOf(t, list, "drawer_closed"))
	}

	// The package is 12 minutes and customers get 15 more.
	env.postJSON("/staff/orders/"+waiting["id"].(string)+"/cancel", "dev-staff", `{"note":"x"}`)
	clk.Advance(27 * time.Minute)
	closeShiftForTest(env, 539000)
	list = env.checklist("closing")
	if got := keysIn(list, "ok"); len(got) != 6 {
		t.Fatalf("ok %v", got)
	}
	env.changeChecklist("closing/finish", `{"staffName":"Lan"}`, http.StatusConflict)
	for _, key := range []string{"clean_booth:1", "switch_off"} {
		env.changeChecklist("closing/tick", fmt.Sprintf(`{"key":%q,"done":true}`, key), http.StatusOK)
	}
	done := env.changeChecklist("closing/finish", `{"staffName":"Lan"}`, http.StatusOK)
	if done["finishedBy"] != "Lan" {
		t.Fatalf("finished by %v", done["finishedBy"])
	}

	// Past midnight it is still this evening, and in the morning a new list begins.
	clk.Advance(5 * time.Hour)
	if env.checklist("closing")["finishedBy"] != "Lan" {
		t.Fatal("the list was forgotten at midnight")
	}
	clk.Advance(4 * time.Hour)
	if next := env.checklist("closing"); next["finishedAt"] != nil || next["day"] != "2025-06-02" {
		t.Fatalf("next day %v %v", next["day"], next["finishedAt"])
	}
}

func TestOpeningChecklistWithoutInternet(t *testing.T) {
	clk := newFakeClock(time.Date(2025, 6, 1, 1, 40, 0, 0, time.UTC))
	env := newAPIEnv(t, 8, clk.Now)
	set := defaultSettings()
	set.DeviceNames = map[string]string{"dev-pos": "iPad cửa 1"}
	set.Checklists.Silent = []string{"internet", "bank", "photos_sent", "printer"}
	env.store.SetSettings(set)

	list := env.checklist("opening")
	want := []string{"internet", "bank", "photos_sent", "printer", "ipad:dev-pos", "drawer_open"}
	if got := keysIn(list, "problem"); !slices.Equal(got, want) {
		t.Fatalf("problems %v", got)
	}
	if itemOf(t, list, "printer")["skip"] != nil {
		t.Fatal("the only printer can be skipped")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	res, events := env.openSSE("/staff/events", "dev-staff")
	defer res.Body.Close()
	list = env.changeChecklist("opening/skip", `{"key":"internet","staffName":"Minh","note":null}`, http.StatusOK)
	if got := keysIn(list, "skipped"); !slices.Equal(got, []string{"internet", "bank", "photos_sent"}) {
		t.Fatalf("skipped %v", got)
	}
	alert, err := events.waitForEvent(ctx, "alert")
	if err != nil {
		t.Fatal(err)
	}
	validateDoc(t, loadValidator(t, "staff.schema.json", "#/$defs/ChecklistSkipAlert"), alert)
	// Pressed twice, told once.
	env.changeChecklist("opening/skip", `{"key":"internet","staffName":"Minh","note":null}`, http.StatusOK)
	alerts := env.getJSON("/staff/alerts", "dev-staff")
	validateDoc(t, loadValidator(t, "staff.schema.json", "#/$defs/DiscrepancyAlertList"), alerts)
	if n := len(alerts["alerts"].([]any)); n != 1 {
		t.Fatalf("%d alerts", n)
	}
	list = env.changeChecklist("opening/tick", `{"key":"internet","done":false}`, http.StatusOK)
	if got := keysIn(list, "skipped"); len(got) != 0 {
		t.Fatalf("still skipped %v", got)
	}
}

func TestChecklistSettingsFromFile(t *testing.T) {
	set := LoadSettingsFile("settings.json")
	if set.Checklists.ClosesAt != "21:00" || strings.Join(set.Checklists.Printers, ",") != "Máy in 1" {
		t.Fatalf("settings %+v", set.Checklists)
	}
}
