package queue

import (
	"slices"
	"strings"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/ipp"
)

// The words of RFC 8011 section 5.4.12 that stop a printer, most useful to staff first.
var reasonWords = []struct {
	word   string
	reason Reason
}{
	{"media-jam", PaperJam},
	{"cover-open", CoverOpen},
	{"door-open", CoverOpen},
	{"interlock-open", CoverOpen},
	{"media-empty", PaperEmpty},
	{"media-needed", PaperEmpty},
	{"input-tray-missing", PaperEmpty},
	{"marker-supply-empty", InkEmpty},
	{"marker-supply-missing", InkEmpty},
	{"offline", PrinterOffline},
	{"shutdown", PrinterOffline},
	{"timed-out", PrinterOffline},
}

// printerReasons turns what the print queue says into the reasons staff see. Only things that stop
// the printer count: "media-low-warning" is not one of them.
func printerReasons(info ipp.PrinterInfo) []Reason {
	var found []Reason
	add := func(r Reason) {
		if !slices.Contains(found, r) {
			found = append(found, r)
		}
	}
	other := false
	for _, w := range reasonWords {
		for _, said := range info.Reasons {
			word, severity := splitSeverity(said)
			// CUPS itself says "offline-report" for a printer that does not answer at all.
			if word == w.word && (severity == "error" || severity == "" || w.reason == PrinterOffline) {
				add(w.reason)
			}
		}
	}
	for _, said := range info.Reasons {
		word, severity := splitSeverity(said)
		known := slices.ContainsFunc(reasonWords, func(w struct {
			word   string
			reason Reason
		}) bool {
			return w.word == word
		})
		other = other || severity == "error" && !known
	}
	if other || len(found) == 0 && info.State == ipp.PrinterStopped {
		add(Unknown)
	}
	return found
}

func splitSeverity(said string) (word, severity string) {
	for _, s := range []string{"error", "warning", "report"} {
		if word, ok := strings.CutSuffix(said, "-"+s); ok {
			return word, s
		}
	}
	return said, ""
}

// connecting reports that the print queue is still trying to reach its printer.
func connecting(info ipp.PrinterInfo) bool {
	return slices.ContainsFunc(info.Reasons, func(s string) bool {
		word, _ := splitSeverity(s)
		return word == "connecting-to-device"
	})
}

func inks(markers []ipp.Marker) []Ink {
	out := []Ink{}
	for _, m := range markers {
		if strings.HasPrefix(m.Type, "waste") {
			continue
		}
		ink := Ink{Name: m.Name}
		if m.Level >= 0 && m.Level <= 100 {
			ink.Percent = &m.Level
		}
		out = append(out, ink)
	}
	return out
}
