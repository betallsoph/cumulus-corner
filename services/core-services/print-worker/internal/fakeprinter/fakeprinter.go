// Package fakeprinter is a printer that prints PNG files instead of paper. It speaks IPP, so
// print-worker can use it directly and CUPS can use it as a driverless printer. For development only.
package fakeprinter

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// Fault is something wrong with the printer until somebody fixes it.
type Fault string

const (
	None    Fault = ""
	Jam     Fault = "jam"
	Cover   Fault = "cover"
	Ink     Fault = "ink"
	Paused  Fault = "paused"
	Offline Fault = "offline"
	Slow    Fault = "slow"
)

// Faults are the names SetFault knows.
var Faults = []Fault{None, Jam, Cover, Ink, Paused, Offline, Slow}

// Drop closes the connection without an answer, once, right after the printer did what was asked.
type Drop string

const (
	DropNothing     Drop = ""
	DropAfterCreate Drop = "create"
	DropAfterSend   Drop = "send"
	// DropBeforeSend loses the picture on the way: the job is there but has no document.
	DropBeforeSend Drop = "before-send"
)

// Sheet is one printed sheet.
type Sheet struct {
	JobName string
	File    string
}

type job struct {
	id      int
	name    string
	copies  int
	state   int
	reasons string
	picture []byte
	started int
}

// Printer is one fake printer. Use New.
type Printer struct {
	dir       string
	sheetTime time.Duration
	stop      chan struct{}
	stopped   sync.WaitGroup

	mu     sync.Mutex
	paper  int
	fault  Fault
	drop   Drop
	abort  bool
	jobs   []*job
	lastID int
	sheets []Sheet
	busy   bool
}

// New starts a printer with this much paper. Each sheet takes sheetTime and becomes a PNG file in dir.
func New(dir string, paper int, sheetTime time.Duration) *Printer {
	p := &Printer{dir: dir, paper: paper, sheetTime: sheetTime, stop: make(chan struct{})}
	p.stopped.Go(p.run)
	return p
}

// Close stops printing.
func (p *Printer) Close() {
	close(p.stop)
	p.stopped.Wait()
}

func (p *Printer) SetFault(f Fault)     { p.set(func() { p.fault = f }) }
func (p *Printer) LoadPaper(sheets int) { p.set(func() { p.paper = sheets }) }
func (p *Printer) DropNext(d Drop)      { p.set(func() { p.drop = d }) }

// AbortNext makes the next job fail the way a broken driver does.
func (p *Printer) AbortNext() { p.set(func() { p.abort = true }) }

// Forget loses every job and starts counting from 1 again, like a print system that was wiped.
func (p *Printer) Forget() { p.set(func() { p.jobs, p.lastID = nil, 0 }) }

func (p *Printer) set(change func()) {
	p.mu.Lock()
	defer p.mu.Unlock()
	change()
}

// Sheets returns what was printed so far.
func (p *Printer) Sheets() []Sheet {
	p.mu.Lock()
	defer p.mu.Unlock()
	return slices.Clone(p.sheets)
}

// blockedLocked says why the printer cannot print now, as an IPP state reason.
func (p *Printer) blockedLocked() string {
	switch p.fault {
	case Jam:
		return "media-jam-error"
	case Cover:
		return "cover-open-error"
	case Ink:
		return "marker-supply-empty-error"
	case Paused:
		return "paused"
	case Offline:
		return "offline"
	}
	if p.paper <= 0 && p.nextLocked() != nil {
		// Like a real tray: nobody notices it is empty until a sheet is needed.
		return "media-empty-error"
	}
	return ""
}

func (p *Printer) nextLocked() *job {
	for _, j := range p.jobs {
		if j.picture != nil && j.state < ipp.JobCanceled {
			return j
		}
	}
	return nil
}

func (p *Printer) run() {
	step := max(p.sheetTime/20, time.Millisecond)
	tick := time.NewTicker(step)
	defer tick.Stop()
	var current *job
	var spent time.Duration
	for {
		select {
		case <-p.stop:
			return
		case <-tick.C:
		}
		p.mu.Lock()
		next := p.nextLocked()
		if next != current {
			current, spent = next, 0
		}
		p.busy = current != nil
		switch {
		case current == nil:
		case p.abort:
			current.state, current.reasons, p.abort = ipp.JobAborted, "aborted-by-system", false
		case p.fault == Paused:
			// CUPS puts the job back in line and would start the sheet again after a resume.
			current.state, current.started, spent = ipp.JobPending, 0, 0
		case p.blockedLocked() != "":
			current.state = ipp.JobStopped
		default:
			current.state = ipp.JobProcessing
			if current.started == 0 {
				current.started = int(time.Now().Unix())
			}
			if p.fault == Slow {
				spent += step / 100
			} else {
				spent += step
			}
			if spent >= p.sheetTime {
				spent = 0
				p.printSheetLocked(current)
			}
		}
		p.mu.Unlock()
	}
}

func (p *Printer) printSheetLocked(j *job) {
	p.paper--
	file := filepath.Join(p.dir, fmt.Sprintf("sheet-%04d.png", len(p.sheets)+1))
	if err := os.WriteFile(file, j.picture, 0o644); err != nil {
		j.state, j.reasons = ipp.JobAborted, "aborted-by-system"
		return
	}
	p.sheets = append(p.sheets, Sheet{JobName: j.name, File: file})
	if j.copies--; j.copies == 0 {
		j.state, j.reasons = ipp.JobCompleted, "job-completed-successfully"
	}
}

// ServeHTTP takes IPP on any path, and orders for the printer itself under /fake.
func (p *Printer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/fake" || r.URL.Path == "/fake/" {
		p.control(w, r)
		return
	}
	p.mu.Lock()
	offline := p.fault == Offline
	p.mu.Unlock()
	if offline {
		panic(http.ErrAbortHandler)
	}
	if r.Method != http.MethodPost {
		http.Error(w, "this is a printer", http.StatusMethodNotAllowed)
		return
	}
	body := http.MaxBytesReader(w, r.Body, 64<<20)
	request, err := ipp.Decode(body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	document, err := io.ReadAll(body)
	if err != nil {
		panic(http.ErrAbortHandler)
	}
	answer := p.answer(request, document, "ipp://"+r.Host+r.URL.Path)
	head, err := answer.Encode()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/ipp")
	_, _ = w.Write(head)
}

// control changes the printer: POST /fake?fault=jam, ?paper=20 or ?drop=send. GET shows it.
func (p *Printer) control(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	if r.Method == http.MethodPost {
		if q.Has("fault") {
			if !slices.Contains(Faults, Fault(q.Get("fault"))) {
				http.Error(w, fmt.Sprintf("fault must be one of %q", Faults), http.StatusBadRequest)
				return
			}
			p.SetFault(Fault(q.Get("fault")))
		}
		if q.Has("paper") {
			sheets, err := strconv.Atoi(q.Get("paper"))
			if err != nil {
				http.Error(w, "paper must be a number", http.StatusBadRequest)
				return
			}
			p.LoadPaper(sheets)
		}
		if q.Has("drop") {
			p.DropNext(Drop(q.Get("drop")))
		}
	}
	p.mu.Lock()
	state := map[string]any{"fault": p.fault, "paper": p.paper, "printed": len(p.sheets), "drop": p.drop}
	p.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(state)
}

func (p *Printer) answer(request *ipp.Message, document []byte, uri string) *ipp.Message {
	p.mu.Lock()
	defer p.mu.Unlock()
	answer := &ipp.Message{Code: ipp.StatusOK, RequestID: request.RequestID}
	head := answer.AddGroup(ipp.TagOperation)
	head.Add("attributes-charset", ipp.TagCharset, "utf-8")
	head.Add("attributes-natural-language", ipp.TagLanguage, "en")
	op := request.Group(ipp.TagOperation)

	addJob := func(j *job) {
		g := answer.AddGroup(ipp.TagJob)
		g.Add("job-id", ipp.TagInteger, j.id)
		g.Add("job-uri", ipp.TagURI, uri+"/"+strconv.Itoa(j.id))
		g.Add("job-name", ipp.TagName, j.name)
		g.Add("job-state", ipp.TagEnum, j.state)
		g.Add("job-state-reasons", ipp.TagKeyword, j.reasons)
		documents := 0
		if j.picture != nil {
			documents = 1
		}
		g.Add("number-of-documents", ipp.TagInteger, documents)
		if j.started == 0 {
			g.Add("time-at-processing", ipp.TagNoValue, nil)
		} else {
			g.Add("time-at-processing", ipp.TagInteger, j.started)
		}
	}
	find := func() *job {
		id, _ := op.Get("job-id").Int()
		if id == 0 {
			// CUPS names the job by its address.
			id, _ = strconv.Atoi(filepath.Base(op.Get("job-uri").Str()))
		}
		for _, j := range p.jobs {
			if j.id == id {
				return j
			}
		}
		answer.Code = ipp.StatusNotFound
		return nil
	}
	dropIf := func(d Drop) {
		if p.drop == d {
			p.drop = DropNothing
			panic(http.ErrAbortHandler)
		}
	}

	switch request.Code {
	case ipp.OpGetPrinterAttr:
		p.describeLocked(answer.AddGroup(ipp.TagPrinter), uri)
	case ipp.OpValidateJob:
	case ipp.OpCreateJob:
		p.lastID++
		j := &job{id: p.lastID, name: op.Get("job-name").Str(), copies: 1, state: ipp.JobHeld, reasons: "job-incoming"}
		if copies, ok := request.Group(ipp.TagJob).Get("copies").Int(); ok {
			j.copies = max(copies, 1)
		}
		p.jobs = append(p.jobs, j)
		dropIf(DropAfterCreate)
		addJob(j)
	case ipp.OpSendDocument:
		dropIf(DropBeforeSend)
		j := find()
		if j == nil {
			break
		}
		if j.picture != nil || j.state >= ipp.JobCanceled {
			answer.Code = ipp.StatusNotPossible
			break
		}
		if _, err := png.DecodeConfig(bytes.NewReader(document)); err != nil {
			answer.Code = ipp.StatusFormatUnknown
			break
		}
		j.picture, j.state, j.reasons = document, ipp.JobPending, "none"
		dropIf(DropAfterSend)
		addJob(j)
	case ipp.OpGetJobAttrs:
		if j := find(); j != nil {
			addJob(j)
		}
	case ipp.OpGetJobs:
		which := op.Get("which-jobs").Str()
		for _, j := range p.jobs {
			finished := j.state >= ipp.JobCanceled
			if which == "all" || finished == (which == "completed") {
				addJob(j)
			}
		}
	case ipp.OpCancelJob:
		if j := find(); j != nil {
			if j.state >= ipp.JobCanceled {
				answer.Code = ipp.StatusNotPossible
			} else {
				j.state, j.reasons = ipp.JobCanceled, "job-canceled-by-user"
			}
		}
	default:
		answer.Code = ipp.StatusOpNotSupported
	}
	return answer
}

// describeLocked answers Get-Printer-Attributes. The long part is what CUPS needs to set up a
// driverless queue ("lpadmin -m everywhere").
func (p *Printer) describeLocked(g *ipp.Group, uri string) {
	state, reason := ipp.PrinterIdle, "none"
	if p.busy {
		state = ipp.PrinterProcessing
	}
	if blocked := p.blockedLocked(); blocked != "" {
		state, reason = ipp.PrinterStopped, blocked
	}
	g.Add("printer-state", ipp.TagEnum, state)
	g.Add("printer-state-reasons", ipp.TagKeyword, reason)
	g.Add("printer-is-accepting-jobs", ipp.TagBoolean, true)
	g.Add("marker-names", ipp.TagName, "Black", "Cyan", "Magenta", "Yellow", "Light Cyan", "Light Magenta", "Maintenance")
	g.Add("marker-types", ipp.TagKeyword, "ink", "ink", "ink", "ink", "ink", "ink", "waste-ink")
	g.Add("marker-colors", ipp.TagName, "#000000", "#00FFFF", "#FF00FF", "#FFFF00", "#80FFFF", "#FF80FF", "none")
	g.Add("marker-levels", ipp.TagInteger, 80, 75, 70, 65, -2, 60, 10)

	g.Add("printer-uri-supported", ipp.TagURI, uri)
	g.Add("uri-authentication-supported", ipp.TagKeyword, "none")
	g.Add("uri-security-supported", ipp.TagKeyword, "none")
	g.Add("printer-name", ipp.TagName, "Fake")
	g.Add("printer-make-and-model", ipp.TagText, "Cumulus Fake Printer")
	g.Add("ipp-versions-supported", ipp.TagKeyword, "1.1", "2.0")
	g.Add("ipp-features-supported", ipp.TagKeyword, "ipp-everywhere")
	g.Add("operations-supported", ipp.TagEnum, int(ipp.OpValidateJob), int(ipp.OpCreateJob), int(ipp.OpSendDocument),
		int(ipp.OpCancelJob), int(ipp.OpGetJobAttrs), int(ipp.OpGetJobs), int(ipp.OpGetPrinterAttr))
	g.Add("charset-configured", ipp.TagCharset, "utf-8")
	g.Add("charset-supported", ipp.TagCharset, "utf-8")
	g.Add("natural-language-configured", ipp.TagLanguage, "en")
	g.Add("generated-natural-language-supported", ipp.TagLanguage, "en")
	g.Add("document-format-default", ipp.TagMimeType, "image/png")
	g.Add("document-format-supported", ipp.TagMimeType, "image/png", "image/pwg-raster")
	g.Add("pdl-override-supported", ipp.TagKeyword, "attempted")
	g.Add("compression-supported", ipp.TagKeyword, "none")
	g.Add("queued-job-count", ipp.TagInteger, 0)
	g.Add("printer-up-time", ipp.TagInteger, 1)
	g.Add("copies-supported", ipp.TagByValue, ipp.Range{Low: 1, High: 99})
	g.Add("copies-default", ipp.TagInteger, 1)
	g.Add("color-supported", ipp.TagBoolean, true)
	g.Add("sides-supported", ipp.TagKeyword, "one-sided")
	g.Add("print-color-mode-supported", ipp.TagKeyword, "color", "auto")
	g.Add("print-color-mode-default", ipp.TagKeyword, "color")
	g.Add("print-quality-supported", ipp.TagEnum, 3, 4, 5)
	g.Add("print-quality-default", ipp.TagEnum, 4)
	g.Add("print-scaling-supported", ipp.TagKeyword, "auto", "fill", "fit", "none")
	g.Add("printer-resolution-supported", ipp.TagByValue, ipp.Resolution{X: 300, Y: 300, Unit: 3})
	g.Add("printer-resolution-default", ipp.TagByValue, ipp.Resolution{X: 300, Y: 300, Unit: 3})
	g.Add("pwg-raster-document-resolution-supported", ipp.TagByValue, ipp.Resolution{X: 300, Y: 300, Unit: 3})
	g.Add("pwg-raster-document-type-supported", ipp.TagKeyword, "srgb_8")
	g.Add("pwg-raster-document-sheet-back", ipp.TagKeyword, "normal")
	g.Add("media-supported", ipp.TagKeyword, "na_index-4x6_4x6in")
	g.Add("media-default", ipp.TagKeyword, "na_index-4x6_4x6in")
	g.Add("media-ready", ipp.TagKeyword, "na_index-4x6_4x6in")
	g.Add("media-type-supported", ipp.TagKeyword, "photographic-glossy", "stationery")
	g.Add("media-source-supported", ipp.TagKeyword, "auto", "main")
	g.Add("media-col-supported", ipp.TagKeyword, "media-size", "media-type", "media-source",
		"media-top-margin", "media-bottom-margin", "media-left-margin", "media-right-margin")
	number := func(name string, n int) ipp.Attr { return ipp.Attr{Name: name, Tag: ipp.TagInteger, Values: []any{n}} }
	size := ipp.Collection{number("x-dimension", 10160), number("y-dimension", 15240)}
	col := func(margin int) ipp.Collection {
		return ipp.Collection{
			{Name: "media-size", Values: []any{size}},
			number("media-top-margin", margin), number("media-bottom-margin", margin),
			number("media-left-margin", margin), number("media-right-margin", margin),
			{Name: "media-type", Tag: ipp.TagKeyword, Values: []any{"photographic-glossy"}},
		}
	}
	g.Add("media-size-supported", ipp.TagByValue, size)
	g.Add("media-col-database", ipp.TagByValue, col(0), col(300))
	g.Add("media-col-default", ipp.TagByValue, col(0))
	g.Add("media-col-ready", ipp.TagByValue, col(0))
	for _, side := range []string{"top", "bottom", "left", "right"} {
		g.Add("media-"+side+"-margin-supported", ipp.TagInteger, 0, 300)
	}
}
