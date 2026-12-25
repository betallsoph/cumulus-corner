// Package api serves shared-contracts/api/print.en.md. Only the API gateway may reach it.
package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/queue"
)

// Config is what the routes need besides the queue.
type Config struct {
	// Booths gives the booth number of a device id.
	Booths          map[string]int
	MaxPictureBytes int64
	Ping            time.Duration
}

type server struct {
	Config
	queue *queue.Queue
	log   *slog.Logger
}

type handler func(w http.ResponseWriter, r *http.Request) error

// route is one call of the contract. Path is written as in the contract, after {API}.
type route struct {
	group, method, path string
	handle              handler
}

func (s *server) routes() []route {
	return []route{
		{"booth", http.MethodPut, "/jobs/{id}", s.putJob},
		{"booth", http.MethodGet, "/jobs/{id}", s.getJob},
		{"staff", http.MethodGet, "/jobs", s.listJobs},
		{"staff", http.MethodPost, "/jobs/{id}/retry", s.retry},
		{"staff", http.MethodPost, "/jobs/{id}/reprint", s.reprint},
		{"staff", http.MethodPost, "/jobs/{id}/cancel", s.cancel},
		{"staff", http.MethodGet, "/printers", s.listPrinters},
		{"staff", http.MethodPost, "/printers/{id}/paper-loaded", s.paperLoaded},
		{"staff", http.MethodGet, "/events", s.events},
	}
}

// deviceKinds are the kinds of the gateway, checked here again in case a route rule there is wrong.
var deviceKinds = map[string]string{"booth": "booth", "staff": "staff-pc"}

// New returns every route of the contract, and /healthz.
func New(q *queue.Queue, cfg Config, log *slog.Logger) http.Handler {
	s := &server{Config: cfg, queue: q, log: log}
	mux := http.NewServeMux()
	for _, r := range s.routes() {
		mux.Handle(r.method+" /"+r.group+r.path, s.wrap(r.group, r.handle))
	}
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		if err := q.Healthy(r.Context()); err != nil {
			s.fail(w, r, &queue.Error{Status: http.StatusServiceUnavailable, Code: "internal", Message: "the database does not answer"})
			return
		}
		answer(w, http.StatusOK, map[string]bool{"ok": true})
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		s.fail(w, r, &queue.Error{Status: http.StatusNotFound, Code: "route_not_found", Message: "not found"})
	})
	return mux
}

func (s *server) wrap(group string, h handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var err error
		switch {
		case r.Header.Get("X-Device-Id") == "" || r.Header.Get("X-Shop-Id") == "":
			err = &queue.Error{Status: http.StatusUnauthorized, Code: "unauthorized_device", Message: "missing gateway headers"}
		case r.Header.Get("X-Device-Kind") != deviceKinds[group]:
			err = &queue.Error{Status: http.StatusForbidden, Code: "forbidden_route", Message: "this device kind may not call this route"}
		default:
			err = h(w, r)
		}
		if err != nil {
			s.fail(w, r, err)
		}
	}
}

func answer(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// fail answers in the shape of ErrorBody. Unknown errors never show their details to the caller.
func (s *server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var known *queue.Error
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &known):
	case errors.As(err, &tooLarge):
		known = &queue.Error{Status: http.StatusRequestEntityTooLarge, Code: "request_too_large", Message: "the request body is too large"}
	default:
		if r.Context().Err() == nil {
			s.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "request", r.Header.Get("X-Request-Id"), "err", err)
		}
		known = &queue.Error{Status: http.StatusInternalServerError, Code: "internal", Message: "something went wrong"}
	}
	if r.Method == http.MethodPut && tooLarge == nil {
		// A booth that is still sending would lose this answer if the connection closed now.
		_, _ = io.Copy(io.Discard, http.MaxBytesReader(w, r.Body, s.MaxPictureBytes))
	}
	answer(w, known.Status, map[string]any{"error": map[string]string{"code": known.Code, "message": known.Message}})
}

var uuid = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// jobID reads the id in the path. Swift writes a UUID in capitals, PostgreSQL in small letters.
func jobID(r *http.Request) (string, error) {
	id := strings.ToLower(r.PathValue("id"))
	if !uuid.MatchString(id) {
		return "", queue.Invalid("the job id must be a UUID")
	}
	return id, nil
}

func (s *server) booth(r *http.Request) (int, error) {
	number, ok := s.Booths[r.Header.Get("X-Device-Id")]
	if !ok {
		return 0, &queue.Error{Status: http.StatusForbidden, Code: "unknown_booth", Message: "this device has no booth number in the settings"}
	}
	return number, nil
}

const maxSessionID = 100

func (s *server) putJob(w http.ResponseWriter, r *http.Request) error {
	booth, err := s.booth(r)
	if err != nil {
		return err
	}
	id, err := jobID(r)
	if err != nil {
		return err
	}
	query := r.URL.Query()
	copies, err := strconv.Atoi(query.Get("copies"))
	if err != nil || copies < 1 || copies > queue.MaxCopies {
		return queue.Invalid("copies must be from 1 to %d", queue.MaxCopies)
	}
	kind := queue.Kind(query.Get("kind"))
	if !slices.Contains([]queue.Kind{queue.KindPackage, queue.KindExtra}, kind) {
		return queue.Invalid("kind must be package or extra")
	}
	if media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || media != "image/png" {
		return queue.Invalid("the body must be image/png")
	}
	job := queue.Submission{ID: id, DeviceID: r.Header.Get("X-Device-Id"), BoothNumber: booth, Kind: kind, Copies: copies}
	if session := query.Get("sessionId"); session != "" {
		if len(session) > maxSessionID || !utf8.ValidString(session) || strings.ContainsRune(session, 0) {
			return queue.Invalid("sessionId is not valid")
		}
		job.SessionID = &session
	}
	saved, created, err := s.queue.Submit(r.Context(), job, http.MaxBytesReader(w, r.Body, s.MaxPictureBytes))
	if err != nil {
		return err
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	answer(w, status, saved)
	return nil
}

func (s *server) getJob(w http.ResponseWriter, r *http.Request) error {
	booth, err := s.booth(r)
	if err != nil {
		return err
	}
	id, err := jobID(r)
	if err != nil {
		return err
	}
	job, err := s.queue.BoothJob(r.Context(), id, booth)
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, job)
	return nil
}

func (s *server) listJobs(w http.ResponseWriter, r *http.Request) error {
	jobs, err := s.queue.Jobs(r.Context(), r.URL.Query().Get("day"))
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, map[string]any{"jobs": jobs})
	return nil
}

func (s *server) retry(w http.ResponseWriter, r *http.Request) error {
	id, err := jobID(r)
	if err != nil {
		return err
	}
	job, err := s.queue.Retry(r.Context(), id)
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, job)
	return nil
}

func (s *server) reprint(w http.ResponseWriter, r *http.Request) error {
	id, err := jobID(r)
	if err != nil {
		return err
	}
	var body struct {
		Copies *int    `json:"copies"`
		Note   *string `json:"note"`
	}
	if err := readJSON(w, r, &body); err != nil {
		return err
	}
	if body.Copies == nil || *body.Copies < 1 || *body.Copies > queue.MaxCopies {
		return queue.Invalid("copies must be from 1 to %d", queue.MaxCopies)
	}
	note, err := cleanNote(body.Note)
	if err != nil {
		return err
	}
	job, err := s.queue.Reprint(r.Context(), id, *body.Copies, note)
	if err != nil {
		return err
	}
	answer(w, http.StatusCreated, job)
	return nil
}

func (s *server) cancel(w http.ResponseWriter, r *http.Request) error {
	id, err := jobID(r)
	if err != nil {
		return err
	}
	var body struct {
		Note *string `json:"note"`
	}
	if err := readJSON(w, r, &body); err != nil {
		return err
	}
	note, err := cleanNote(body.Note)
	if err != nil {
		return err
	}
	job, err := s.queue.Cancel(r.Context(), id, note)
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, job)
	return nil
}

func (s *server) listPrinters(w http.ResponseWriter, r *http.Request) error {
	printers, err := s.queue.Printers(r.Context())
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, map[string]any{"printers": printers})
	return nil
}

func (s *server) paperLoaded(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Sheets *int `json:"sheets"`
	}
	if err := readJSON(w, r, &body); err != nil {
		return err
	}
	if body.Sheets == nil {
		return queue.Invalid("sheets is missing")
	}
	printer, err := s.queue.PaperLoaded(r.Context(), r.PathValue("id"), *body.Sheets)
	if err != nil {
		return err
	}
	answer(w, http.StatusOK, printer)
	return nil
}

func (s *server) events(w http.ResponseWriter, r *http.Request) error {
	events, stop, err := s.queue.Subscribe(r.Context())
	if err != nil {
		return err
	}
	defer stop()
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	out := http.NewResponseController(w)
	ping := time.NewTicker(s.Ping)
	defer ping.Stop()
	for {
		if out.Flush() != nil {
			return nil
		}
		select {
		case <-r.Context().Done():
			return nil
		case <-ping.C:
			_, err = io.WriteString(w, ": ping\n\n")
		case e, open := <-events:
			if !open {
				return nil
			}
			_, err = fmt.Fprintf(w, "event: %s\ndata: %s\n\n", e.Name, e.Data)
		}
		if err != nil {
			return nil
		}
	}
}

func readJSON(w http.ResponseWriter, r *http.Request, into any) error {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(into); err != nil {
		return queue.Invalid("the body is not valid")
	}
	return nil
}

const maxNote = 300

// cleanNote reads a note staff must write.
func cleanNote(note *string) (string, error) {
	if note == nil {
		return "", queue.Invalid("note is missing")
	}
	text := strings.TrimSpace(*note)
	if text == "" || utf8.RuneCountInString(text) > maxNote || strings.ContainsRune(text, 0) {
		return "", queue.Invalid("note must have 1 to %d characters", maxNote)
	}
	return text, nil
}
