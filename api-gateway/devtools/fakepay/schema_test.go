package fakepay

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"
)

func gatewayHeaders(device, shop string) http.Header {
	h := make(http.Header)
	h.Set("X-Device-Id", device)
	h.Set("X-Shop-Id", shop)
	return h
}

func loadValidator(t *testing.T, schemaFile, ref string) *jsonschema.Schema {
	t.Helper()
	root, err := repoRoot()
	if err != nil {
		t.Fatal(err)
	}
	dir := filepath.Join(root, "shared-contracts", "schemas")
	c := jsonschema.NewCompiler()
	for _, name := range []string{"common.schema.json", "package.schema.json", "pos.schema.json", "addon.schema.json", "staff.schema.json"} {
		path := filepath.Join(dir, name)
		b, err := os.ReadFile(path)
		if err != nil {
			continue
		}
		var doc any
		if err := json.Unmarshal(b, &doc); err != nil {
			t.Fatal(err)
		}
		url := "file://" + path
		if err := c.AddResource(url, doc); err != nil {
			t.Fatal(err)
		}
	}
	sch, err := c.Compile("file://" + filepath.Join(dir, schemaFile) + ref)
	if err != nil {
		t.Fatal(err)
	}
	return sch
}

func validateDoc(t *testing.T, sch *jsonschema.Schema, doc map[string]any) {
	t.Helper()
	var v any
	raw, _ := json.Marshal(doc)
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	if err := sch.Validate(v); err != nil {
		t.Fatalf("schema: %v for %s", err, raw)
	}
}

type apiEnv struct {
	t      *testing.T
	store  *Store
	server *httptest.Server
	client *http.Client
}

func newAPIEnv(t *testing.T, autoPaySec int, nowFn ...func() time.Time) *apiEnv {
	t.Helper()
	store, err := NewStore("DL01", autoPaySec, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(nowFn) > 0 && nowFn[0] != nil {
		store.SetNowFunc(nowFn[0])
	}
	srv := NewServer(store)
	t.Cleanup(srv.Close)
	ts := httptest.NewServer(srv.Handler())
	t.Cleanup(ts.Close)
	return &apiEnv{t: t, store: store, server: ts, client: ts.Client()}
}

func (e *apiEnv) url(path string) string { return e.server.URL + path }

func (e *apiEnv) do(req *http.Request) (*http.Response, map[string]any) {
	e.t.Helper()
	resp, err := e.client.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNoContent {
		return resp, nil
	}
	var m map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&m); err != nil {
		e.t.Fatalf("decode %s: %v", req.URL.Path, err)
	}
	return resp, m
}

func (e *apiEnv) getJSON(path, device string) map[string]any {
	e.t.Helper()
	req, _ := http.NewRequest(http.MethodGet, e.url(path), nil)
	req.Header = gatewayHeaders(device, "DL01")
	_, m := e.do(req)
	return m
}

func (e *apiEnv) postJSON(path, device, body string) (int, map[string]any) {
	e.t.Helper()
	req, _ := http.NewRequest(http.MethodPost, e.url(path), strings.NewReader(body))
	req.Header = gatewayHeaders(device, "DL01")
	req.Header.Set("Content-Type", "application/json")
	resp, err := e.client.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNoContent {
		return resp.StatusCode, nil
	}
	var m map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&m); err != nil {
		e.t.Fatalf("post %s: %v", path, err)
	}
	return resp.StatusCode, m
}

func (e *apiEnv) createPOSOrder(device, method string) map[string]any {
	e.t.Helper()
	body := `{"packageId":"hoc-sinh","people":2,"zaloPhone":null,"zaloConsent":false,"lang":"vi","method":"` + method + `"}`
	_, m := e.postJSON("/pos/orders", device, body)
	return m
}

func heartbeatBody() string {
	return heartbeatBodyAt(time.Now().UTC())
}

func heartbeatBodyAt(at time.Time) string {
	return `{"screen":"idle","lang":"vi","orderId":null,"build":"test-build","at":"` + at.Format(time.RFC3339) + `"}`
}

type sseReader struct {
	br *bufio.Reader
}

func (e *apiEnv) openSSE(path, device string) (*http.Response, *sseReader) {
	e.t.Helper()
	req, _ := http.NewRequest(http.MethodGet, e.url(path), nil)
	req.Header = gatewayHeaders(device, "DL01")
	resp, err := e.client.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	if resp.StatusCode != http.StatusOK {
		e.t.Fatalf("sse open %s: %d", path, resp.StatusCode)
	}
	return resp, &sseReader{br: bufio.NewReader(resp.Body)}
}

type sseMessage struct {
	event   string
	data    string
	comment string
}

func (r *sseReader) readMessage(ctx context.Context) (sseMessage, error) {
	var msg sseMessage
	for {
		select {
		case <-ctx.Done():
			return msg, ctx.Err()
		default:
		}
		line, err := r.br.ReadString('\n')
		if err != nil {
			return msg, err
		}
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			if msg.event != "" || msg.data != "" || msg.comment != "" {
				return msg, nil
			}
			continue
		}
		if strings.HasPrefix(line, ":") {
			msg.comment = strings.TrimSpace(strings.TrimPrefix(line, ":"))
			continue
		}
		if strings.HasPrefix(line, "event: ") {
			msg.event = strings.TrimPrefix(line, "event: ")
			continue
		}
		if strings.HasPrefix(line, "data: ") {
			msg.data = strings.TrimPrefix(line, "data: ")
		}
	}
}

func (r *sseReader) waitForEvent(ctx context.Context, event string) (map[string]any, error) {
	for {
		msg, err := r.readMessage(ctx)
		if err != nil {
			return nil, err
		}
		if msg.comment == "ping" {
			continue
		}
		if msg.event != event {
			continue
		}
		var m map[string]any
		if err := json.Unmarshal([]byte(msg.data), &m); err != nil {
			return nil, err
		}
		return m, nil
	}
}

func (r *sseReader) waitForPing(ctx context.Context) error {
	for {
		msg, err := r.readMessage(ctx)
		if err != nil {
			return err
		}
		if msg.comment == "ping" {
			return nil
		}
	}
}

func TestRouteSchemas(t *testing.T) {
	posCatalog := loadValidator(t, "package.schema.json", "#/$defs/Catalog")
	posStatus := loadValidator(t, "pos.schema.json", "#/$defs/PosStatus")
	posOrder := loadValidator(t, "pos.schema.json", "#/$defs/Order")
	staffStatus := loadValidator(t, "staff.schema.json", "#/$defs/StaffStatus")
	staffOrder := loadValidator(t, "staff.schema.json", "#/$defs/StaffOrder")
	staffOrderList := loadValidator(t, "staff.schema.json", "#/$defs/StaffOrderList")
	handoverSch := loadValidator(t, "staff.schema.json", "#/$defs/Handover")
	orderHandover := loadValidator(t, "staff.schema.json", "#/$defs/OrderHandoverResponse")
	deviceList := loadValidator(t, "staff.schema.json", "#/$defs/DeviceStatusList")
	deviceStatus := loadValidator(t, "staff.schema.json", "#/$defs/DeviceStatus")

	start := time.Date(2025, 6, 1, 10, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)
	env := newAPIEnv(t, 8, clk.Now)

	validateDoc(t, posCatalog, env.getJSON("/pos/catalog", "dev-pos"))
	validateDoc(t, posStatus, env.getJSON("/pos/status", "dev-pos"))
	validateDoc(t, staffStatus, env.getJSON("/staff/status", "dev-staff"))
	validateDoc(t, posCatalog, env.getJSON("/staff/catalog", "dev-staff"))

	cash := env.createPOSOrder("dev-pos", "cash")
	validateDoc(t, posOrder, cash)
	cashID := cash["id"].(string)

	clk.Advance(time.Millisecond)
	bank := env.createPOSOrder("dev-pos", "bank")
	validateDoc(t, posOrder, bank)
	bankID := bank["id"].(string)

	validateDoc(t, posOrder, env.getJSON("/pos/orders/"+cashID, "dev-pos"))
	validateDoc(t, staffOrder, env.getJSON("/staff/orders/"+cashID, "dev-staff"))

	day := start.Format("2006-01-02")
	list := env.getJSON("/staff/orders?day="+day, "dev-staff")
	validateDoc(t, staffOrderList, list)

	_, switched := env.postJSON("/pos/orders/"+bankID+"/cash", "dev-pos", "")
	validateDoc(t, posOrder, switched)

	_, renewed := env.postJSON("/pos/orders/"+bankID+"/renew", "dev-pos", "")
	validateDoc(t, posOrder, renewed)

	statusLeave, _ := env.postJSON("/pos/orders/"+cashID+"/leave", "dev-pos", "")
	if statusLeave != http.StatusNoContent {
		t.Fatalf("leave status %d", statusLeave)
	}

	statusHB, _ := env.postJSON("/pos/device/heartbeat", "dev-pos", heartbeatBodyAt(start))
	if statusHB != http.StatusNoContent {
		t.Fatalf("heartbeat status %d", statusHB)
	}

	openShiftForTest(env, "Schema", 0)

	_, conf := env.postJSON("/staff/orders/"+cashID+"/confirm-cash", "dev-staff", "")
	validateDoc(t, orderHandover, conf)

	_, reveal := env.postJSON("/staff/orders/"+cashID+"/reveal-pin", "dev-staff", "")
	validateDoc(t, handoverSch, reveal)

	clk.Advance(time.Millisecond)
	paidID := env.createPOSOrder("dev-pos", "bank")
	env.store.mu.Lock()
	if rec, ok := env.store.orders[paidID["id"].(string)]; ok {
		rec.staffJSON["status"] = "paid_late"
		rec.staffJSON["ticket"] = nil
	}
	env.store.mu.Unlock()
	_, issued := env.postJSON("/staff/orders/"+paidID["id"].(string)+"/issue-ticket", "dev-staff", `{"note":"late ticket"}`)
	validateDoc(t, orderHandover, issued)

	clk.Advance(time.Millisecond)
	dup := env.createPOSOrder("dev-pos", "cash")
	env.store.mu.Lock()
	if dupRec, ok := env.store.orders[dup["id"].(string)]; ok {
		dupRec.staffJSON["status"] = "duplicate"
		dupRec.staffJSON["needsAction"] = true
		dupRec.staffJSON["needsActionReason"] = "duplicate"
	}
	env.store.mu.Unlock()
	_, resolved := env.postJSON("/staff/orders/"+dup["id"].(string)+"/resolve", "dev-staff", `{"note":"ok duplicate"}`)
	validateDoc(t, staffOrder, resolved)

	clk.Advance(time.Millisecond)
	cancelTarget := env.createPOSOrder("dev-pos", "bank")
	_, cancelled := env.postJSON("/staff/orders/"+cancelTarget["id"].(string)+"/cancel", "dev-staff", `{"note":"customer left"}`)
	validateDoc(t, staffOrder, cancelled)

	_, manual := env.postJSON("/staff/tickets", "dev-staff", `{"packageId":"hoc-sinh","people":1,"note":"walk-in"}`)
	if manual == nil {
		t.Fatal("manual ticket body")
	}
	validateDoc(t, orderHandover, manual)

	env.postJSON("/pos/device/heartbeat", "ipad-a", heartbeatBodyAt(start))
	devices := env.getJSON("/staff/devices", "dev-staff")
	validateDoc(t, deviceList, devices)

	statusReset, _ := env.postJSON("/staff/devices/ipad-a/reset", "dev-staff", "")
	if statusReset != http.StatusNoContent {
		t.Fatalf("reset %d", statusReset)
	}
	for _, d := range devices["devices"].([]any) {
		validateDoc(t, deviceStatus, d.(map[string]any))
	}

	resp, sr := env.openSSE("/pos/events", "dev-pos")
	defer resp.Body.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	stEvt, err := sr.waitForEvent(ctx, "status")
	if err != nil {
		t.Fatalf("pos status event: %v", err)
	}
	validateDoc(t, posStatus, stEvt)

	staffResp, staffSR := env.openSSE("/staff/events", "dev-staff")
	defer staffResp.Body.Close()
	ctx2, cancel2 := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel2()
	stStaff, err := staffSR.waitForEvent(ctx2, "status")
	if err != nil {
		t.Fatalf("staff status event: %v", err)
	}
	validateDoc(t, staffStatus, stStaff)
	devEvt, err := staffSR.waitForEvent(ctx2, "device")
	if err != nil {
		t.Fatalf("staff device event: %v", err)
	}
	validateDoc(t, deviceStatus, devEvt)

	ctxPing, cancelPing := context.WithTimeout(context.Background(), 18*time.Second)
	defer cancelPing()
	if err := sr.waitForPing(ctxPing); err != nil {
		t.Fatalf("pos ping: %v", err)
	}
}

func TestCashFlowBankFlowReset(t *testing.T) {
	posOrder := loadValidator(t, "pos.schema.json", "#/$defs/Order")
	start := time.Date(2025, 6, 1, 10, 0, 0, 0, time.UTC)
	clk := newFakeClock(start)
	env := newAPIEnv(t, 1, clk.Now)

	resp1, r1 := env.openSSE("/pos/events", "ipad-1")
	defer resp1.Body.Close()
	resp2, r2 := env.openSSE("/pos/events", "ipad-2")
	defer resp2.Body.Close()

	helloCtx, helloCancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer helloCancel()
	if _, err := r1.waitForEvent(helloCtx, "status"); err != nil {
		t.Fatal(err)
	}
	if _, err := r2.waitForEvent(helloCtx, "status"); err != nil {
		t.Fatal(err)
	}

	orderCh := make(chan map[string]any, 1)
	errCh := make(chan error, 1)
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		for {
			o, err := r1.waitForEvent(ctx, "order")
			if err != nil {
				errCh <- err
				return
			}
			if o["status"] == "paid" {
				orderCh <- o
				return
			}
		}
	}()

	cashID := env.createPOSOrder("ipad-1", "cash")["id"].(string)

	openShiftForTest(env, "Flow", 0)

	_, conf := env.postJSON("/staff/orders/"+cashID+"/confirm-cash", "dev-staff", "")
	pin := conf["handover"].(map[string]any)["pin"].(string)
	if pin == "" {
		t.Fatal("no pin")
	}

	select {
	case evt := <-orderCh:
		validateDoc(t, posOrder, evt)
		if evt["status"] != "paid" {
			t.Fatalf("order event status %v", evt["status"])
		}
		ticket, ok := evt["ticket"].(map[string]any)
		if !ok || ticket == nil {
			t.Fatal("order event missing ticket")
		}
		if ticket["pin"] == nil || ticket["pin"] == "" {
			t.Fatal("order event missing pin in ticket")
		}
	case err := <-errCh:
		t.Fatalf("wait order event: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("timeout waiting for iPad order event")
	}

	listReq, _ := http.NewRequest(http.MethodGet, env.url("/staff/orders"), nil)
	listReq.Header = gatewayHeaders("dev-staff", "DL01")
	listResp, _ := env.client.Do(listReq)
	raw, _ := io.ReadAll(listResp.Body)
	listResp.Body.Close()
	if strings.Contains(string(raw), pin) {
		t.Fatal("pin in list response")
	}

	bankID := env.createPOSOrder("ipad-1", "bank")["id"].(string)
	clk.Advance(1500 * time.Millisecond)
	env.store.runDueAutoPays()
	paid := env.getJSON("/pos/orders/"+bankID, "ipad-1")
	if paid["status"] != "paid" {
		t.Fatalf("bank pay status %v", paid["status"])
	}

	clk.Advance(time.Millisecond)
	renewID := env.createPOSOrder("ipad-1", "bank")["id"].(string)
	_, _ = env.postJSON("/pos/orders/"+renewID+"/renew", "ipad-1", "")
	clk.Advance(1500 * time.Millisecond)
	env.store.runDueAutoPays()
	renewed := env.getJSON("/pos/orders/"+renewID, "ipad-1")
	if renewed["status"] != "paid" {
		t.Fatalf("renew bank autopay status %v", renewed["status"])
	}

	reset1 := make(chan struct{}, 1)
	reset2 := make(chan struct{}, 1)
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		_, err := r1.waitForEvent(ctx, "reset")
		if err == nil {
			reset1 <- struct{}{}
		}
	}()
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		_, err := r2.waitForEvent(ctx, "reset")
		if err == nil {
			reset2 <- struct{}{}
		}
	}()

	statusReset, _ := env.postJSON("/staff/devices/ipad-1/reset", "dev-staff", "")
	if statusReset != http.StatusNoContent {
		t.Fatalf("reset %d", statusReset)
	}

	select {
	case <-reset1:
	case <-time.After(3 * time.Second):
		t.Fatal("ipad-1 did not receive reset event")
	}
	select {
	case <-reset2:
		t.Fatal("ipad-2 received reset event")
	case <-time.After(500 * time.Millisecond):
	}
}

func TestStaffOrdersDayFilter(t *testing.T) {
	// 18:00 UTC is the next calendar day in Asia/Ho_Chi_Minh (UTC+7).
	fixed := time.Date(2025, 6, 15, 18, 0, 0, 0, time.UTC)
	clk := newFakeClock(fixed)
	env := newAPIEnv(t, 8, clk.Now)

	_ = env.createPOSOrder("dev-pos", "cash")

	loc, err := time.LoadLocation("Asia/Ho_Chi_Minh")
	if err != nil {
		t.Fatal(err)
	}
	utcDay := fixed.Format("2006-01-02")
	shopDay := fixed.In(loc).Format("2006-01-02")
	if utcDay == shopDay {
		t.Fatalf("test setup: utc day %s must differ from shop day %s", utcDay, shopDay)
	}

	unrelatedDay := fixed.In(loc).Add(-48 * time.Hour).Format("2006-01-02")
	list := env.getJSON("/staff/orders?day="+unrelatedDay, "dev-staff")
	orders := list["orders"].([]any)
	if len(orders) != 0 {
		t.Fatalf("expected no orders for %s, got %d", unrelatedDay, len(orders))
	}

	listShop := env.getJSON("/staff/orders?day="+shopDay, "dev-staff")
	if len(listShop["orders"].([]any)) == 0 {
		t.Fatalf("expected orders for shop day %s", shopDay)
	}

	listUTC := env.getJSON("/staff/orders?day="+utcDay, "dev-staff")
	if len(listUTC["orders"].([]any)) != 0 {
		t.Fatalf("expected no orders for utc calendar day %s (order belongs to shop day %s)", utcDay, shopDay)
	}
}

func TestOrderCodesUniqueUnderConcurrency(t *testing.T) {
	store, err := NewStore("DL01", 8, "")
	if err != nil {
		t.Fatal(err)
	}
	s := NewServer(store)
	t.Cleanup(s.Close)
	ts := httptest.NewServer(s.Handler())
	defer ts.Close()
	client := ts.Client()
	const n = 32
	var wg sync.WaitGroup
	codes := make(chan string, n)
	body := `{"packageId":"hoc-sinh","people":2,"zaloPhone":null,"zaloConsent":false,"lang":"vi","method":"cash"}`
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			req, _ := http.NewRequest(http.MethodPost, ts.URL+"/pos/orders", strings.NewReader(body))
			req.Header = gatewayHeaders(fmt.Sprintf("ipad-%d", i), "DL01")
			req.Header.Set("Content-Type", "application/json")
			resp, err := client.Do(req)
			if err != nil {
				t.Error(err)
				return
			}
			var o map[string]any
			_ = json.NewDecoder(resp.Body).Decode(&o)
			resp.Body.Close()
			if c, ok := o["code"].(string); ok {
				codes <- c
			}
		}(i)
	}
	wg.Wait()
	close(codes)
	seen := make(map[string]struct{})
	for c := range codes {
		if _, dup := seen[c]; dup {
			t.Fatalf("duplicate code %s", c)
		}
		seen[c] = struct{}{}
	}
	if len(seen) != n {
		t.Fatalf("got %d codes want %d", len(seen), n)
	}
}
