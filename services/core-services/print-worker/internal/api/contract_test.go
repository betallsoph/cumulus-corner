package api

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/pictures"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/queue"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/testdb"
)

const contracts = "../../../../../shared-contracts"

type shop struct {
	t       *testing.T
	url     string
	printer *fakeprinter.Printer
	schemas *jsonschema.Compiler
}

// openShop runs the real routes over HTTP on a scratch database with one fake printer.
func openShop(t *testing.T) *shop {
	t.Helper()
	printer := fakeprinter.New(t.TempDir(), 20, 20*time.Millisecond)
	ippServer := httptest.NewServer(printer)
	t.Cleanup(func() { ippServer.Close(); printer.Close() })
	client, err := ipp.NewClient(strings.Replace(ippServer.URL, "http", "ipp", 1)+"/ipp/print", "")
	if err != nil {
		t.Fatal(err)
	}
	folder, err := pictures.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	log := slog.New(slog.DiscardHandler)
	q, err := queue.Open(t.Context(), testdb.New(t), folder, queue.Config{
		Printers:  []queue.PrinterConfig{{ID: "l8050-1", Name: "Máy in 1", TrayCapacity: 20, PaperLowAt: 2, Client: client}},
		SlowLimit: time.Second, Poll: 10 * time.Millisecond, OfflineAfter: 100 * time.Millisecond, KeepAfterDone: time.Hour,
	}, log)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(q.Close)
	cfg := Config{Booths: map[string]int{"booth-a": 1, "booth-b": 2}, MaxPictureBytes: 200_000, Ping: 30 * time.Millisecond}
	server := httptest.NewServer(New(q, cfg, log))
	t.Cleanup(func() { q.CloseBoards(); server.Close() })

	compiler := jsonschema.NewCompiler()
	compiler.AssertFormat()
	for _, name := range []string{"common", "package", "pos", "print"} {
		raw, err := os.ReadFile(filepath.Join(contracts, "schemas", name+".schema.json"))
		if err != nil {
			t.Fatal(err)
		}
		doc, err := jsonschema.UnmarshalJSON(bytes.NewReader(raw))
		if err != nil {
			t.Fatal(err)
		}
		if err := compiler.AddResource("https://contract/"+name+".schema.json", doc); err != nil {
			t.Fatal(err)
		}
	}
	return &shop{t, server.URL, printer, compiler}
}

// shape fails when body is not exactly what the contract promises. Name looks like "print.PrintJob".
func (s *shop) shape(name string, body []byte) map[string]any {
	s.t.Helper()
	file, def, _ := strings.Cut(name, ".")
	schema, err := s.schemas.Compile("https://contract/" + file + ".schema.json#/$defs/" + def)
	if err != nil {
		s.t.Fatal(err)
	}
	doc, err := jsonschema.UnmarshalJSON(bytes.NewReader(body))
	if err != nil {
		s.t.Fatalf("%s: %v in %q", name, err, body)
	}
	if err := schema.Validate(doc); err != nil {
		s.t.Fatalf("%v\n%s", err, body)
	}
	return doc.(map[string]any)
}

func (s *shop) call(device, method, path, contentType string, body io.Reader) (int, []byte) {
	s.t.Helper()
	req, err := http.NewRequest(method, s.url+path, body)
	if err != nil {
		s.t.Fatal(err)
	}
	req.Header.Set("X-Device-Id", device)
	req.Header.Set("X-Shop-Id", "DL01")
	req.Header.Set("X-Device-Kind", "booth")
	if strings.HasPrefix(device, "staff") {
		req.Header.Set("X-Device-Kind", "staff-pc")
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		s.t.Fatal(err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(res.Body)
	if err != nil {
		s.t.Fatal(err)
	}
	return res.StatusCode, raw
}

func (s *shop) staff(method, path, body string) (int, []byte) {
	s.t.Helper()
	return s.call("staff-1", method, "/staff"+path, "application/json", strings.NewReader(body))
}

func (s *shop) put(device, id, query string, picture []byte) (int, []byte) {
	s.t.Helper()
	return s.call(device, http.MethodPut, "/booth/jobs/"+id+"?"+query, "image/png", bytes.NewReader(picture))
}

func (s *shop) wantError(status int, code string) func(int, []byte) {
	s.t.Helper()
	return func(got int, body []byte) {
		s.t.Helper()
		doc := s.shape("pos.ErrorBody", body)
		if gotCode := doc["error"].(map[string]any)["code"]; got != status || gotCode != code {
			s.t.Errorf("got %d %v, want %d %s", got, gotCode, status, code)
		}
	}
}

func (s *shop) job(status int, body []byte) (int, map[string]any) {
	s.t.Helper()
	return status, s.shape("print.PrintJob", body)
}

func (s *shop) waitState(id, state string) map[string]any {
	s.t.Helper()
	for until := time.Now().Add(10 * time.Second); time.Now().Before(until); time.Sleep(5 * time.Millisecond) {
		if _, job := s.job(s.call("booth-a", http.MethodGet, "/booth/jobs/"+id, "", nil)); job["state"] == state {
			return job
		}
	}
	s.t.Fatalf("job %s never became %s", id, state)
	return nil
}

func sheetPicture(t *testing.T, width int, shade uint8) []byte {
	t.Helper()
	var b bytes.Buffer
	img := image.NewPaletted(image.Rect(0, 0, width, 1800), color.Palette{color.Gray{Y: shade}})
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

const (
	job1 = "0b7a3c1e-5a34-4d5c-8a1d-000000000001"
	job2 = "0b7a3c1e-5a34-4d5c-8a1d-000000000002"
	job3 = "0b7a3c1e-5a34-4d5c-8a1d-000000000003"
)

func TestBoothRoutes(t *testing.T) {
	s := openShop(t)
	picture := sheetPicture(t, 1200, 100)
	const query = "copies=2&kind=package&sessionId=S-1"

	// Swift writes UUIDs in capitals.
	status, job := s.job(s.put("booth-a", strings.ToUpper(job1), query, picture))
	if status != 201 || job["id"] != job1 || job["state"] != "waiting" || job["sessionId"] != "S-1" || job["boothNumber"] != json.Number("1") {
		t.Errorf("got %d %v", status, job)
	}
	if status, job = s.job(s.put("booth-a", job1, query, picture)); status != 200 || job["id"] != job1 {
		t.Errorf("sent again: got %d %v", status, job)
	}
	job = s.waitState(job1, "done")
	if job["printerId"] != "l8050-1" || job["finishedAt"] == nil {
		t.Errorf("got %v", job)
	}
	if n := len(s.printer.Sheets()); n != 2 {
		t.Errorf("printed %d sheets, want 2", n)
	}

	s.wantError(409, "job_conflict")(s.put("booth-a", job1, "copies=3&kind=package", picture))
	s.wantError(409, "job_conflict")(s.put("booth-a", job1, query, sheetPicture(t, 1200, 7)))
	s.wantError(404, "job_not_found")(s.call("booth-b", http.MethodGet, "/booth/jobs/"+job1, "", nil))
	s.wantError(404, "job_not_found")(s.call("booth-a", http.MethodGet, "/booth/jobs/"+job2, "", nil))
	s.wantError(400, "invalid_request")(s.call("booth-a", http.MethodGet, "/booth/jobs/7", "", nil))
	s.wantError(403, "unknown_booth")(s.put("booth-x", job2, query, picture))
	s.wantError(403, "unknown_booth")(s.call("booth-x", http.MethodGet, "/booth/jobs/"+job1, "", nil))
	for _, bad := range []string{
		"kind=package", "copies=0&kind=package", "copies=13&kind=package", "copies=1.5&kind=package", "copies=1",
		"copies=1&kind=reprint", "copies=1&kind=extra&sessionId=" + strings.Repeat("x", 101), "copies=1&kind=extra&sessionId=%00",
	} {
		s.wantError(400, "invalid_request")(s.put("booth-a", job2, bad, picture))
	}
	s.wantError(400, "invalid_request")(s.put("booth-a", "not-a-uuid", query, picture))
	s.wantError(400, "invalid_request")(s.put("booth-a", job2, query, sheetPicture(t, 1201, 1)))
	s.wantError(400, "invalid_request")(s.put("booth-a", job2, query, []byte("not a picture")))
	s.wantError(400, "invalid_request")(s.call("booth-a", http.MethodPut, "/booth/jobs/"+job2+"?"+query, "image/jpeg", bytes.NewReader(picture)))
	s.wantError(413, "request_too_large")(s.put("booth-a", job2, query, make([]byte, 200_001)))
	if n := len(s.printer.Sheets()); n != 2 {
		t.Errorf("printed %d sheets, want 2", n)
	}
}

func TestStaffRoutes(t *testing.T) {
	s := openShop(t)
	board := s.listen()
	s.shape("print.PrinterStatus", board.wait(t, "printer", nil))

	picture := sheetPicture(t, 1200, 100)
	s.job(s.put("booth-a", job1, "copies=1&kind=extra", picture))
	s.waitState(job1, "done")
	s.shape("print.PrintJob", board.wait(t, "print_job", func(d map[string]any) bool { return d["state"] == "done" }))
	s.shape("print.PrinterStatus", board.wait(t, "printer", func(d map[string]any) bool { return d["sheetsLeft"] == 19.0 }))

	status, list := s.staff(http.MethodGet, "/jobs", "")
	if jobs := s.shape("print.PrintJobList", list)["jobs"].([]any); status != 200 || len(jobs) != 1 {
		t.Errorf("got %d %s", status, list)
	}
	_, list = s.staff(http.MethodGet, "/jobs?day=2020-01-01", "")
	if jobs := s.shape("print.PrintJobList", list)["jobs"].([]any); len(jobs) != 0 {
		t.Errorf("got %s", list)
	}
	s.wantError(400, "invalid_request")(s.staff(http.MethodGet, "/jobs?day=today", ""))

	s.wantError(409, "invalid_state")(s.staff(http.MethodPost, "/jobs/"+job1+"/retry", ""))
	s.wantError(409, "invalid_state")(s.staff(http.MethodPost, "/jobs/"+job1+"/cancel", `{"note":"x"}`))
	s.wantError(404, "job_not_found")(s.staff(http.MethodPost, "/jobs/"+job2+"/retry", ""))
	for _, bad := range []string{``, `{}`, `{"copies":1}`, `{"copies":0,"note":"x"}`, `{"copies":13,"note":"x"}`, `{"copies":1,"note":"  "}`, `{"copies":"1","note":"x"}`, `{"copies":1,"note":"x","y":1}`} {
		s.wantError(400, "invalid_request")(s.staff(http.MethodPost, "/jobs/"+job1+"/reprint", bad))
	}
	status, again := s.job(s.staff(http.MethodPost, "/jobs/"+job1+"/reprint", `{"copies":2,"note":" bị sọc "}`))
	if status != 201 || again["kind"] != "reprint" || again["reprintOf"] != job1 || again["note"] != "bị sọc" {
		t.Errorf("got %d %v", status, again)
	}
	s.waitState(again["id"].(string), "done")

	// A sheet nobody can be sure about: staff read why, then send it again.
	s.printer.AbortNext()
	s.job(s.put("booth-a", job2, "copies=1&kind=package", picture))
	if stuck := s.waitState(job2, "stuck"); stuck["reason"] != "unknown" || stuck["note"] == nil {
		t.Errorf("got %v", stuck)
	}
	if status, _ := s.job(s.staff(http.MethodPost, "/jobs/"+job2+"/retry", "")); status != 200 {
		t.Errorf("got %d", status)
	}
	s.waitState(job2, "done")

	s.printer.SetFault(fakeprinter.Slow)
	s.job(s.put("booth-a", job3, "copies=1&kind=package", picture))
	s.wantError(409, "invalid_state")(s.staff(http.MethodPost, "/jobs/"+job3+"/reprint", `{"copies":1,"note":"x"}`))
	s.wantError(400, "invalid_request")(s.staff(http.MethodPost, "/jobs/"+job3+"/cancel", `{"note":""}`))
	status, cancelled := s.job(s.staff(http.MethodPost, "/jobs/"+job3+"/cancel", `{"note":"khách đổi ý"}`))
	if status != 200 || cancelled["state"] != "cancelled" || cancelled["note"] != "khách đổi ý" {
		t.Errorf("got %d %v", status, cancelled)
	}

	status, printers := s.staff(http.MethodGet, "/printers", "")
	all := s.shape("print.PrinterList", printers)["printers"].([]any)
	if first := all[0].(map[string]any); status != 200 || len(all) != 1 || first["name"] != "Máy in 1" || len(first["inks"].([]any)) != 6 {
		t.Errorf("got %d %s", status, printers)
	}
	status, loaded := s.staff(http.MethodPost, "/printers/l8050-1/paper-loaded", `{"sheets":15}`)
	if s.shape("print.PrinterStatus", loaded)["sheetsLeft"] != json.Number("15") || status != 200 {
		t.Errorf("got %d %s", status, loaded)
	}
	s.wantError(404, "printer_not_found")(s.staff(http.MethodPost, "/printers/nope/paper-loaded", `{"sheets":15}`))
	for _, bad := range []string{`{}`, `{"sheets":0}`, `{"sheets":21}`} {
		s.wantError(400, "invalid_request")(s.staff(http.MethodPost, "/printers/l8050-1/paper-loaded", bad))
	}
}

func TestOnlyTheGatewayMayCall(t *testing.T) {
	s := openShop(t)
	for _, r := range (&server{}).routes() {
		path := "/" + r.group + strings.ReplaceAll(r.path, "{id}", job1)
		req, err := http.NewRequest(r.method, s.url+path, nil)
		if err != nil {
			t.Fatal(err)
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		body, _ := io.ReadAll(res.Body)
		res.Body.Close()
		s.wantError(401, "unauthorized_device")(res.StatusCode, body)
		other := map[string]string{"booth": "staff-1", "staff": "booth-a"}[r.group]
		s.wantError(403, "forbidden_route")(s.call(other, r.method, path, "", nil))
	}
	s.wantError(404, "route_not_found")(s.staff(http.MethodGet, "/nothing", ""))
	res, err := http.Get(s.url + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 200 {
		t.Errorf("healthz: %d", res.StatusCode)
	}
}

// The routes in the code, in both contract files and in the OpenAPI file must be the same.
func TestRoutesMatchTheContract(t *testing.T) {
	var want []string
	for _, r := range (&server{}).routes() {
		want = append(want, r.method+" /"+r.group+r.path)
	}
	slices.Sort(want)

	call := regexp.MustCompile("^\\| `(GET|PUT|POST|PATCH|DELETE) \\{API\\}([^`? ]*)")
	for _, name := range []string{"print.md", "print.en.md"} {
		var got []string
		group := ""
		for _, line := range lines(t, name) {
			switch {
			case strings.HasPrefix(line, "## 3."):
				group = "/booth"
			case strings.HasPrefix(line, "## 4."):
				group = "/staff"
			}
			if m := call.FindStringSubmatch(line); m != nil {
				got = append(got, m[1]+" "+group+m[2])
			}
		}
		slices.Sort(got)
		if !slices.Equal(got, want) {
			t.Errorf("%s:\n got %v\nwant %v", name, got, want)
		}
	}

	var got []string
	path := ""
	openPath, openMethod := regexp.MustCompile(`^  (/\S*):$`), regexp.MustCompile(`^    (get|put|post|patch|delete):$`)
	for _, line := range lines(t, "print.openapi.yaml") {
		if m := openPath.FindStringSubmatch(line); m != nil {
			path = m[1]
		}
		if m := openMethod.FindStringSubmatch(line); m != nil {
			got = append(got, strings.ToUpper(m[1])+" "+path)
		}
	}
	slices.Sort(got)
	if !slices.Equal(got, want) {
		t.Errorf("print.openapi.yaml:\n got %v\nwant %v", got, want)
	}
}

func lines(t *testing.T, name string) []string {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(contracts, "api", name))
	if err != nil {
		t.Fatal(err)
	}
	return strings.Split(string(raw), "\n")
}

type board struct{ messages chan string }

// listen opens the live channel like the staff board does.
func (s *shop) listen() *board {
	s.t.Helper()
	req, err := http.NewRequestWithContext(s.t.Context(), http.MethodGet, s.url+"/staff/events", nil)
	if err != nil {
		s.t.Fatal(err)
	}
	req.Header = http.Header{"X-Device-Id": {"staff-1"}, "X-Device-Kind": {"staff-pc"}, "X-Shop-Id": {"DL01"}}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		s.t.Fatal(err)
	}
	if res.StatusCode != 200 || res.Header.Get("Content-Type") != "text/event-stream" {
		s.t.Fatalf("got %d %v", res.StatusCode, res.Header)
	}
	s.t.Cleanup(func() { res.Body.Close() })
	b := &board{make(chan string, 1000)}
	go func() {
		defer close(b.messages)
		scanner := bufio.NewScanner(res.Body)
		scanner.Split(func(data []byte, _ bool) (int, []byte, error) {
			if i := bytes.Index(data, []byte("\n\n")); i >= 0 {
				return i + 2, data[:i], nil
			}
			return 0, nil, nil
		})
		for scanner.Scan() {
			b.messages <- scanner.Text()
		}
	}()
	return b
}

// wait returns the data of the next event with this name that matches.
func (b *board) wait(t *testing.T, name string, match func(map[string]any) bool) []byte {
	t.Helper()
	timeout := time.After(5 * time.Second)
	for {
		select {
		case message, open := <-b.messages:
			if !open {
				t.Fatal("the live channel ended")
			}
			data, ok := strings.CutPrefix(message, fmt.Sprintf("event: %s\ndata: ", name))
			if !ok {
				continue
			}
			var doc map[string]any
			if err := json.Unmarshal([]byte(data), &doc); err != nil {
				t.Fatal(err)
			}
			if match == nil || match(doc) {
				return []byte(data)
			}
		case <-timeout:
			t.Fatalf("no %s event", name)
		}
	}
}

func TestLiveChannelPings(t *testing.T) {
	b := openShop(t).listen()
	timeout := time.After(5 * time.Second)
	for {
		select {
		case message := <-b.messages:
			if message == ": ping" {
				return
			}
		case <-timeout:
			t.Fatal("no ping")
		}
	}
}
