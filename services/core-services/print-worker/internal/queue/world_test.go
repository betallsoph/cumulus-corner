package queue

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/png"
	"log/slog"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/pictures"
	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/testdb"
)

const (
	sheetTime = 40 * time.Millisecond
	slowLimit = 600 * time.Millisecond
)

// world is a queue with fake printers and a scratch database.
type world struct {
	t       *testing.T
	ctx     context.Context
	dbURL   string
	cfg     Config
	folder  pictures.Folder
	picDir  string
	q       *Queue
	printer []*fakeprinter.Printer
	server  []*httptest.Server
}

func newWorld(t *testing.T, printers int, change ...func(*Config)) *world {
	t.Helper()
	w := &world{t: t, ctx: t.Context(), dbURL: testdb.New(t), picDir: t.TempDir()}
	w.cfg = Config{SlowLimit: slowLimit, Poll: 10 * time.Millisecond, OfflineAfter: 60 * time.Millisecond, KeepAfterDone: time.Hour}
	for i := range printers {
		p := fakeprinter.New(t.TempDir(), 20, sheetTime)
		server := httptest.NewServer(p)
		t.Cleanup(func() { server.Close(); p.Close() })
		client, err := ipp.NewClient(strings.Replace(server.URL, "http", "ipp", 1)+"/ipp/print", "")
		if err != nil {
			t.Fatal(err)
		}
		id := string(rune('a' + i))
		w.printer = append(w.printer, p)
		w.server = append(w.server, server)
		w.cfg.Printers = append(w.cfg.Printers, PrinterConfig{ID: id, Name: "Máy " + id, TrayCapacity: 20, PaperLowAt: 2, Client: client})
	}
	for _, c := range change {
		c(&w.cfg)
	}
	var err error
	if w.folder, err = pictures.Open(w.picDir); err != nil {
		t.Fatal(err)
	}
	w.start()
	t.Cleanup(func() {
		if w.q != nil {
			w.q.Close()
		}
	})
	return w
}

func (w *world) start() {
	w.t.Helper()
	q, err := Open(w.ctx, w.dbURL, w.folder, w.cfg, slog.New(slog.NewTextHandler(testLog{w.t}, nil)))
	if err != nil {
		w.t.Fatal(err)
	}
	w.q = q
}

func (w *world) stop() {
	w.q.Close()
	w.q = nil
}

type testLog struct{ t *testing.T }

func (l testLog) Write(b []byte) (int, error) {
	l.t.Log(strings.TrimSpace(string(b)))
	return len(b), nil
}

var sheetPictures sync.Map

// sheetPicture is a small PNG file of the right size. Each shade is another picture.
func sheetPicture(t testing.TB, shade uint8) []byte {
	t.Helper()
	if ready, ok := sheetPictures.Load(shade); ok {
		return ready.([]byte)
	}
	img := image.NewPaletted(image.Rect(0, 0, pictures.Width, pictures.Height), color.Palette{color.Gray{Y: shade}})
	var b bytes.Buffer
	if err := (&png.Encoder{CompressionLevel: png.BestSpeed}).Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	sheetPictures.Store(shade, b.Bytes())
	return b.Bytes()
}

func (w *world) submit(copies int) Job {
	w.t.Helper()
	job, created, err := w.q.Submit(w.ctx, Submission{ID: newUUID(), DeviceID: "booth-a", BoothNumber: 1, Kind: KindPackage, Copies: copies},
		bytes.NewReader(sheetPicture(w.t, 100)))
	if err != nil || !created {
		w.t.Fatalf("submit: created %v, %v", created, err)
	}
	return job
}

func (w *world) job(id string) Job {
	w.t.Helper()
	job, err := w.q.BoothJob(w.ctx, id, 1)
	if err != nil {
		w.t.Fatal(err)
	}
	return job
}

// submitAndHold sends a job and returns when printer 0 has its first sheet and is slow with it.
func (w *world) submitAndHold(copies int) Job {
	w.t.Helper()
	w.printer[0].SetFault(fakeprinter.Slow)
	job := w.submit(copies)
	eventually(w.t, "the sheet must be at the printer", func() bool {
		s, err := w.q.active(w.ctx, "a")
		return err == nil && s != nil && s.JobID == job.ID && s.State == sheetPrinting
	})
	return job
}

// eventually waits until ok returns true.
func eventually(t testing.TB, what string, ok func() bool) {
	t.Helper()
	until := time.Now().Add(15 * time.Second)
	for !ok() {
		if time.Now().After(until) {
			t.Fatalf("waited too long: %s", what)
		}
		time.Sleep(3 * time.Millisecond)
	}
}

func (w *world) waitState(id string, state State) Job {
	w.t.Helper()
	var job Job
	eventually(w.t, "job "+id+" must be "+string(state), func() bool {
		job = w.job(id)
		return job.State == state
	})
	return job
}

func (w *world) waitStuck(id string, reason Reason) Job {
	w.t.Helper()
	eventually(w.t, "job "+id+" must be stuck with "+string(reason), func() bool {
		job := w.job(id)
		return job.State == StateStuck && *job.Reason == reason
	})
	return w.job(id)
}

// stays checks that nothing changes for a moment.
func (w *world) stays(what string, ok func() bool) {
	w.t.Helper()
	until := time.Now().Add(6 * sheetTime)
	for time.Now().Before(until) {
		if !ok() {
			w.t.Fatal(what)
		}
		time.Sleep(3 * time.Millisecond)
	}
}

// sheetsOf counts how many sheets of a job came out of all printers.
func (w *world) sheetsOf(id string) int {
	n := 0
	for i := range w.printer {
		n += w.sheetsAt(i, id)
	}
	return n
}

func (w *world) sheetsAt(printer int, id string) int {
	n := 0
	for _, s := range w.printer[printer].Sheets() {
		if strings.Contains(s.JobName, id) {
			n++
		}
	}
	return n
}

func (w *world) status(printer int) PrinterStatus {
	w.t.Helper()
	all, err := w.q.Printers(w.ctx)
	if err != nil {
		w.t.Fatal(err)
	}
	return all[printer]
}

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.q.pool.Exec(w.ctx, sql, args...); err != nil {
		w.t.Fatal(err)
	}
}

func (w *world) pictureFiles() int {
	w.t.Helper()
	files, err := os.ReadDir(w.picDir)
	if err != nil {
		w.t.Fatal(err)
	}
	return len(files)
}

func wantError(t testing.TB, err error, code string) {
	t.Helper()
	var e *Error
	if !errors.As(err, &e) || e.Code != code {
		t.Fatalf("got error %v, want %s", err, code)
	}
}
