// Package queue keeps the print jobs in PostgreSQL and gives them to the printers one sheet at a
// time. Its first rule: no sheet is ever printed twice without a person asking for it.
package queue

import (
	"fmt"
	"net/http"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// Kind, State and Reason are the words of shared-contracts/api/print.en.md.
type (
	Kind   string
	State  string
	Reason string
)

const (
	KindPackage Kind = "package"
	KindExtra   Kind = "extra"
	KindReprint Kind = "reprint"

	StateWaiting   State = "waiting"
	StatePrinting  State = "printing"
	StateDone      State = "done"
	StateStuck     State = "stuck"
	StateCancelled State = "cancelled"

	PaperEmpty     Reason = "paper_empty"
	PaperJam       Reason = "paper_jam"
	CoverOpen      Reason = "cover_open"
	InkEmpty       Reason = "ink_empty"
	PrinterOffline Reason = "printer_offline"
	TooSlow        Reason = "too_slow"
	Unknown        Reason = "unknown"
)

// MaxCopies is the most sheets one job may ask for.
const MaxCopies = 12

// Job is PrintJob in the contract.
type Job struct {
	ID          string     `json:"id"`
	BoothNumber int        `json:"boothNumber"`
	SessionID   *string    `json:"sessionId"`
	Kind        Kind       `json:"kind"`
	Copies      int        `json:"copies"`
	State       State      `json:"state"`
	Reason      *Reason    `json:"reason"`
	PrinterID   *string    `json:"printerId"`
	CreatedAt   time.Time  `json:"createdAt"`
	StartedAt   *time.Time `json:"startedAt"`
	FinishedAt  *time.Time `json:"finishedAt"`
	ReprintOf   *string    `json:"reprintOf"`
	Note        *string    `json:"note"`
}

// PrinterStatus is PrinterStatus in the contract.
type PrinterStatus struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	State        string   `json:"state"`
	Reasons      []Reason `json:"reasons"`
	SheetsLeft   int      `json:"sheetsLeft"`
	TrayCapacity int      `json:"trayCapacity"`
	PaperLow     bool     `json:"paperLow"`
	Inks         []Ink    `json:"inks"`
	WaitingJobs  int      `json:"waitingJobs"`
}

// Ink is one ink of a printer. Percent is nil when the printer does not know.
type Ink struct {
	Name    string `json:"name"`
	Percent *int   `json:"percent"`
}

// Error is an answer the caller can understand. Everything else is a fault of this program.
type Error struct {
	Status  int
	Code    string
	Message string
}

func (e *Error) Error() string { return e.Message }

var (
	errJobNotFound     = &Error{http.StatusNotFound, "job_not_found", "there is no such print job"}
	errPrinterNotFound = &Error{http.StatusNotFound, "printer_not_found", "there is no such printer"}
	errConflict        = &Error{http.StatusConflict, "job_conflict", "this id was already used for another picture or another number of copies"}
	errState           = &Error{http.StatusConflict, "invalid_state", "the job cannot do this now"}
	errPictureDeleted  = &Error{http.StatusGone, "picture_deleted", "the picture was deleted, it cannot be printed again"}
)

// Invalid is an invalid_request answer.
func Invalid(format string, args ...any) *Error {
	return &Error{http.StatusBadRequest, "invalid_request", fmt.Sprintf(format, args...)}
}

// PrinterConfig is one printer and how to reach its print queue.
type PrinterConfig struct {
	ID           string
	Name         string
	TrayCapacity int
	PaperLowAt   int
	Client       *ipp.Client
	Options      []ipp.Attr
}

// Config is how the queue behaves.
type Config struct {
	Printers []PrinterConfig
	// SlowLimit is how long one sheet may take before staff are told.
	SlowLimit time.Duration
	Poll      time.Duration
	// OfflineAfter is how long a print queue may stay silent before the printer counts as offline.
	OfflineAfter time.Duration
	// KeepAfterDone is how long the picture stays after the job ended, for a reprint.
	KeepAfterDone time.Duration
}
