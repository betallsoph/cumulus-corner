package fakepay

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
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
	for _, name := range []string{"common.schema.json", "package.schema.json", "pos.schema.json", "staff.schema.json"} {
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

func TestRouteSchemas(t *testing.T) {
	posCatalog := loadValidator(t, "package.schema.json", "#/$defs/Catalog")
	posStatus := loadValidator(t, "pos.schema.json", "#/$defs/PosStatus")
	posOrder := loadValidator(t, "pos.schema.json", "#/$defs/Order")
	staffStatus := loadValidator(t, "staff.schema.json", "#/$defs/StaffStatus")
	staffOrder := loadValidator(t, "staff.schema.json", "#/$defs/StaffOrder")
	store, _ := NewStore("DL01", 8)
	s := NewServer(store)
	ts := httptest.NewServer(s.Handler())
	defer ts.Close()

	client := ts.Client()
	get := func(path, device string) map[string]any {
		req, _ := http.NewRequest(http.MethodGet, ts.URL+path, nil)
		req.Header = gatewayHeaders(device, "DL01")
		resp, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		var m map[string]any
		if err := json.NewDecoder(resp.Body).Decode(&m); err != nil {
			t.Fatal(err)
		}
		return m
	}
	validateDoc(t, posCatalog, get("/pos/catalog", "dev-pos"))
	validateDoc(t, posStatus, get("/pos/status", "dev-pos"))
	validateDoc(t, staffStatus, get("/staff/status", "dev-staff"))

	create := `{"packageId":"hoc-sinh","people":2,"zaloPhone":null,"zaloConsent":false,"lang":"vi","method":"cash"}`
	req, _ := http.NewRequest(http.MethodPost, ts.URL+"/pos/orders", strings.NewReader(create))
	req.Header = gatewayHeaders("dev-pos", "DL01")
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	var order map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&order); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	validateDoc(t, posOrder, order)
	list := get("/staff/orders", "dev-staff")
	orders := list["orders"].([]any)
	validateDoc(t, staffOrder, orders[0].(map[string]any))
}

func TestCashFlowBankFlowReset(t *testing.T) {
	store, _ := NewStore("DL01", 1)
	s := NewServer(store)
	ts := httptest.NewServer(s.Handler())
	defer ts.Close()
	client := ts.Client()

	create := func(method string) string {
		body := `{"packageId":"hoc-sinh","people":2,"zaloPhone":null,"zaloConsent":false,"lang":"vi","method":"` + method + `"}`
		req, _ := http.NewRequest(http.MethodPost, ts.URL+"/pos/orders", strings.NewReader(body))
		req.Header = gatewayHeaders("ipad-1", "DL01")
		req.Header.Set("Content-Type", "application/json")
		resp, _ := client.Do(req)
		var o map[string]any
		_ = json.NewDecoder(resp.Body).Decode(&o)
		resp.Body.Close()
		return o["id"].(string)
	}

	// cash
	cashID := create("cash")
	conf, _ := http.NewRequest(http.MethodPost, ts.URL+"/staff/orders/"+cashID+"/confirm-cash", nil)
	conf.Header = gatewayHeaders("staff-1", "DL01")
	confResp, _ := client.Do(conf)
	var confBody map[string]any
	_ = json.NewDecoder(confResp.Body).Decode(&confBody)
	confResp.Body.Close()
	pin := confBody["handover"].(map[string]any)["pin"].(string)
	if pin == "" {
		t.Fatal("no pin")
	}
	listReq, _ := http.NewRequest(http.MethodGet, ts.URL+"/staff/orders", nil)
	listReq.Header = gatewayHeaders("staff-1", "DL01")
	listResp, _ := client.Do(listReq)
	raw, _ := io.ReadAll(listResp.Body)
	listResp.Body.Close()
	if strings.Contains(string(raw), pin) {
		t.Fatal("pin in list response")
	}

	// bank
	bankID := create("bank")
	time.Sleep(1500 * time.Millisecond)
	get, _ := http.NewRequest(http.MethodGet, ts.URL+"/pos/orders/"+bankID, nil)
	get.Header = gatewayHeaders("ipad-1", "DL01")
	getResp, _ := client.Do(get)
	var paid map[string]any
	_ = json.NewDecoder(getResp.Body).Decode(&paid)
	getResp.Body.Close()
	if paid["status"] != "paid" {
		t.Fatalf("bank pay status %v", paid["status"])
	}

	// reset only targeted ipad
	reset, _ := http.NewRequest(http.MethodPost, ts.URL+"/staff/devices/ipad-1/reset", nil)
	reset.Header = gatewayHeaders("staff-1", "DL01")
	resetResp, _ := client.Do(reset)
	resetResp.Body.Close()
	if resetResp.StatusCode != 204 {
		t.Fatalf("reset %d", resetResp.StatusCode)
	}
}
