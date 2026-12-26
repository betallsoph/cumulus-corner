package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math/rand/v2"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/settings"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/testdb"
)

// The test program can also be the real program, so a test can kill it.
func TestMain(m *testing.M) {
	if os.Getenv("RUN_PRINT_WORKER") == "1" {
		main()
		return
	}
	os.Exit(m.Run())
}

func TestExampleSettings(t *testing.T) {
	s, err := settings.Load("../../settings.example.json")
	if err != nil {
		t.Fatal(err)
	}
	if s.SlowLimitSeconds != 60 || s.MaxPictureBytes != 20<<20 || s.Printers[0].TrayCapacity != 20 {
		t.Errorf("got %+v", s)
	}
	for name, wrong := range map[string]string{
		"misspelled":  `{"printer": []}`,
		"no printers": `{}`,
		"two alike": `{"printers": [{"id":"a","name":"A","address":"ipp://x/1","trayCapacity":20},
			{"id":"a","name":"B","address":"ipp://x/2","trayCapacity":20}]}`,
		"copies":  `{"printers": [{"id":"a","name":"A","address":"ipp://x/1","trayCapacity":20,"options":{"copies":2}}]}`,
		"booth 0": `{"boothDevices":{"d":0},"printers": [{"id":"a","name":"A","address":"ipp://x/1","trayCapacity":20}]}`,
	} {
		path := filepath.Join(t.TempDir(), "settings.json")
		if err := os.WriteFile(path, []byte(wrong), 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := settings.Load(path); err == nil {
			t.Errorf("%s: must be refused", name)
		}
	}
}

type lockedBuffer struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (l *lockedBuffer) Write(p []byte) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.Write(p)
}

func (l *lockedBuffer) String() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.b.String()
}

// The program is killed again and again at random moments, like a power cut, while a booth keeps
// sending the same jobs until each one is accepted. Every sheet must come out exactly once.
func TestKilledAtRandomMoments(t *testing.T) {
	var printers []*fakeprinter.Printer
	var list []map[string]any
	for i := range 2 {
		p := fakeprinter.New(t.TempDir(), 1000, 60*time.Millisecond)
		server := httptest.NewServer(p)
		t.Cleanup(func() { server.Close(); p.Close() })
		printers = append(printers, p)
		list = append(list, map[string]any{
			"id": fmt.Sprintf("p%d", i), "name": "Máy in", "trayCapacity": 20, "paperLowAt": 2,
			"address": strings.Replace(server.URL, "http", "ipp", 1) + "/ipp/print",
		})
	}
	free, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	address := free.Addr().String()
	free.Close()
	raw, err := json.Marshal(map[string]any{
		"listen": address, "boothDevices": map[string]int{"booth-a": 1}, "pictureDir": t.TempDir(), "printers": list,
	})
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "settings.json")
	if err := os.WriteFile(path, raw, 0o600); err != nil {
		t.Fatal(err)
	}
	database := testdb.New(t)

	var log lockedBuffer
	t.Cleanup(func() {
		if t.Failed() {
			t.Log(log.String())
		}
	})
	start := func() *exec.Cmd {
		cmd := exec.Command(os.Args[0], "-settings", path)
		cmd.Env = append(os.Environ(), "RUN_PRINT_WORKER=1", "DATABASE_URL="+database)
		cmd.Stderr = &log
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		return cmd
	}

	call := func(method, id string, body io.Reader) (int, map[string]any) {
		req, err := http.NewRequest(method, "http://"+address+"/booth/jobs/"+id+"?copies=3&kind=package", body)
		if err != nil {
			t.Fatal(err)
		}
		req.Header = http.Header{"X-Device-Id": {"booth-a"}, "X-Device-Kind": {"booth"}, "X-Shop-Id": {"DL01"}, "Content-Type": {"image/png"}}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			return 0, nil
		}
		defer res.Body.Close()
		var job map[string]any
		if json.NewDecoder(res.Body).Decode(&job) != nil {
			return 0, nil
		}
		return res.StatusCode, job
	}
	pressRetry := func(id string) {
		req, err := http.NewRequest(http.MethodPost, "http://"+address+"/staff/jobs/"+id+"/retry", nil)
		if err != nil {
			t.Fatal(err)
		}
		req.Header = http.Header{"X-Device-Id": {"staff-1"}, "X-Device-Kind": {"staff-pc"}, "X-Shop-Id": {"DL01"}}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			t.Errorf("retry of %s: status %d", id, res.StatusCode)
		}
	}
	var picture bytes.Buffer
	if err := fakeprinter.WriteSample(&picture); err != nil {
		t.Fatal(err)
	}
	const jobs = 14
	id := func(i int) string { return fmt.Sprintf("0b7a3c1e-5a34-4d5c-8a1d-%012d", i) }
	send := func(i int) {
		for until := time.Now().Add(60 * time.Second); ; time.Sleep(20 * time.Millisecond) {
			status, _ := call(http.MethodPut, id(i), bytes.NewReader(picture.Bytes()))
			if status == 200 || status == 201 {
				return
			}
			if time.Now().After(until) {
				t.Errorf("job %d was never accepted, last answer %d", i, status)
				return
			}
		}
	}
	// Most jobs are already in line when the killing starts, two more arrive meanwhile.
	for _, p := range printers {
		p.SetFault(fakeprinter.Cover)
	}
	first := start()
	for i := range jobs - 2 {
		send(i)
	}
	if err := first.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	_ = first.Wait()
	for _, p := range printers {
		p.SetFault(fakeprinter.None)
	}
	var booth sync.WaitGroup
	booth.Go(func() {
		send(jobs - 2)
		send(jobs - 1)
	})

	for round := range 20 {
		cmd := start()
		switch round {
		case 5:
			printers[0].DropNext(fakeprinter.DropAfterCreate)
		case 10:
			printers[1].DropNext(fakeprinter.DropBeforeSend)
		case 15:
			printers[0].DropNext(fakeprinter.DropAfterSend)
		}
		// Some rounds end during the start itself, the others in the middle of the work.
		if round%5 != 0 {
			for until := time.Now().Add(20 * time.Second); time.Now().Before(until); time.Sleep(5 * time.Millisecond) {
				if res, err := http.Get("http://" + address + "/healthz"); err == nil {
					res.Body.Close()
					break
				}
			}
		}
		time.Sleep(rand.N(250 * time.Millisecond))
		if err := cmd.Process.Kill(); err != nil {
			t.Fatal(err)
		}
		_ = cmd.Wait()
	}
	if n := len(printers[0].Sheets()) + len(printers[1].Sheets()); n == 0 || n >= 3*jobs {
		t.Errorf("%d sheets came out while the program was being killed, so this test proves nothing", n)
	}
	last := start()
	booth.Wait()
	// Killed three times in a row while sending one and the same sheet, the program stops and asks
	// staff. It knows that nothing came out, so staff may press without looking at the tray.
	const nothingCameOut = "chưa có tờ nào ra thêm"
	for i := range jobs {
		for until := time.Now().Add(30 * time.Second); ; time.Sleep(20 * time.Millisecond) {
			_, job := call(http.MethodGet, id(i), nil)
			if job["state"] == "done" {
				break
			}
			if note, _ := job["note"].(string); job["state"] == "stuck" && strings.Contains(note, nothingCameOut) {
				pressRetry(id(i))
			}
			if time.Now().After(until) {
				t.Fatalf("job %d is not done: %v", i, job)
			}
		}
	}
	// And it stops cleanly when asked.
	if err := last.Process.Signal(syscall.SIGTERM); err != nil {
		t.Fatal(err)
	}
	if err := last.Wait(); err != nil {
		t.Errorf("a normal stop: %v", err)
	}
	count := map[string]int{}
	for _, p := range printers {
		for _, s := range p.Sheets() {
			count[strings.Split(s.JobName, "-s")[0]]++
		}
	}
	for i := range jobs {
		if n := count["cumulus-"+id(i)]; n != 3 {
			t.Errorf("job %d: %d sheets came out, want 3", i, n)
		}
	}
}
