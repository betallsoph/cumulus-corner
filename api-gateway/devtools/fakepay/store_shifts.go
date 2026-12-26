package fakepay

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"
)

type cashEntry struct {
	at          time.Time
	amountVnd   int
	source      string
	referenceID string
}

type shiftRecord struct {
	id                      string
	shopCode                string
	staffName               string
	openedAt                time.Time
	openingAmountVnd        int
	closedAt                *time.Time
	countedAmountVnd        *int
	note                    *string
	status                  string
	entries                 []cashEntry
	expectedAmountVnd       *int
	differenceVnd           *int
	recordedHandoverDiffVnd *int
}

type alertRecord struct {
	id                string
	shiftID           string
	shopCode          string
	alertType         string
	expectedAmountVnd int
	countedAmountVnd  int
	differenceVnd     int
	note              *string
	recipients        []string
	createdAt         time.Time
	// skip is the whole alert when it is about a skipped checklist item instead.
	skip map[string]any
}

func (s *Store) shopDay(at time.Time) string {
	loc, err := time.LoadLocation("Asia/Ho_Chi_Minh")
	if err != nil {
		loc = time.UTC
	}
	return at.In(loc).Format("2006-01-02")
}

func differenceLevel(threshold, diffVnd int) string {
	if diffVnd == 0 {
		return "match"
	}
	abs := diffVnd
	if abs < 0 {
		abs = -abs
	}
	if abs >= threshold {
		return "alert"
	}
	return "small"
}

func (s *Store) openShift(staffName string, openingAmountVnd int) (map[string]any, error) {
	staffName = strings.TrimSpace(staffName)
	if staffName == "" || openingAmountVnd < 0 {
		return nil, errors.New("invalid request")
	}
	now := s.now()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.openShiftLocked() != nil {
		return nil, ErrShiftAlreadyOpen
	}
	s.shiftSeq++
	id := fmt.Sprintf("shift-%d", s.shiftSeq)
	rec := &shiftRecord{
		id: id, shopCode: s.ShopCode, staffName: staffName,
		openedAt: now, openingAmountVnd: openingAmountVnd,
		status: "open", entries: nil,
	}
	s.shifts = append(s.shifts, rec)

	if last := s.lastClosedLocked(); last != nil && last.countedAmountVnd != nil {
		prev := *last.countedAmountVnd
		diff := openingAmountVnd - prev
		if diff != 0 {
			switch differenceLevel(s.settings.DiscrepancyThresholdVnd, diff) {
			case "alert":
				alert := s.createAlertLocked(rec.id, "handover", prev, openingAmountVnd, diff, nil)
				go s.broadcastStaffAlert(alertToJSON(alert))
			case "small":
				d := diff
				rec.recordedHandoverDiffVnd = &d
			}
		}
	}
	shift := shiftToJSON(rec)
	go s.broadcastShiftState()
	return shift, nil
}

func (s *Store) openShiftLocked() *shiftRecord {
	for _, sh := range s.shifts {
		if sh.status == "open" && sh.shopCode == s.ShopCode {
			return sh
		}
	}
	return nil
}

func (s *Store) lastClosedLocked() *shiftRecord {
	var last *shiftRecord
	for _, sh := range s.shifts {
		if sh.status != "closed" || sh.shopCode != s.ShopCode {
			continue
		}
		if last == nil || sh.closedAt.After(*last.closedAt) {
			last = sh
		}
	}
	return last
}

func shiftCashCollected(sh *shiftRecord) int {
	sum := 0
	for _, e := range sh.entries {
		sum += e.amountVnd
	}
	return sum
}

func (s *Store) shiftStateLocked() map[string]any {
	open := s.openShiftLocked()
	var openJ, lastJ any
	if open != nil {
		openJ = shiftToJSON(open)
	} else {
		openJ = nil
	}
	if last := s.lastClosedLocked(); last != nil {
		lastJ = shiftToJSON(last)
	} else {
		lastJ = nil
	}
	entries := []map[string]any{}
	collected := 0
	if open != nil {
		for _, e := range open.entries {
			collected += e.amountVnd
			entries = append(entries, cashEntryToJSON(e))
		}
	}
	return map[string]any{
		"shift": openJ, "lastClosed": lastJ,
		"entries": entries, "cashCollectedVnd": collected,
	}
}

func (s *Store) getShiftState() map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.shiftStateLocked()
}

func (s *Store) addCashEntryLocked(shift *shiftRecord, amountVnd int, source, refID string) {
	if shift == nil || shift.status != "open" || amountVnd <= 0 {
		return
	}
	shift.entries = append(shift.entries, cashEntry{
		at: s.now(), amountVnd: amountVnd, source: source, referenceID: refID,
	})
}

func (s *Store) requireOpenShiftLocked() (*shiftRecord, error) {
	sh := s.openShiftLocked()
	if sh == nil {
		return nil, ErrNoOpenShift
	}
	return sh, nil
}

func (s *Store) closeShift(countedAmountVnd int, note *string) (map[string]any, error) {
	if countedAmountVnd < 0 {
		return nil, errors.New("invalid request")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	sh, err := s.requireOpenShiftLocked()
	if err != nil {
		return nil, err
	}
	now := s.now()
	expected := sh.openingAmountVnd
	entries := make([]map[string]any, 0, len(sh.entries))
	for _, e := range sh.entries {
		expected += e.amountVnd
		entries = append(entries, cashEntryToJSON(e))
	}
	diff := countedAmountVnd - expected
	level := differenceLevel(s.settings.DiscrepancyThresholdVnd, diff)
	var alertJSON any
	if level == "alert" {
		n := note
		alert := s.createAlertLocked(sh.id, "close", expected, countedAmountVnd, diff, n)
		alertJSON = alertToJSON(alert)
	}
	sh.status = "closed"
	sh.closedAt = &now
	sh.countedAmountVnd = &countedAmountVnd
	sh.note = note
	sh.expectedAmountVnd = &expected
	sh.differenceVnd = &diff
	closed := shiftToJSON(sh)
	result := map[string]any{
		"shift":             closed,
		"expectedAmountVnd": expected,
		"countedAmountVnd":  countedAmountVnd,
		"differenceVnd":     diff,
		"level":             level,
		"entries":           entries,
		"alert":             alertJSON,
	}
	if level != "alert" {
		result["alert"] = nil
	}
	go s.broadcastShiftState()
	if level == "alert" {
		if a, ok := alertJSON.(map[string]any); ok {
			go s.broadcastStaffAlert(a)
		}
	}
	return result, nil
}

func (s *Store) createAlertLocked(shiftID, alertType string, expected, counted, diff int, note *string) *alertRecord {
	s.alertSeq++
	rec := &alertRecord{
		id:      fmt.Sprintf("alert-%d", s.alertSeq),
		shiftID: shiftID, shopCode: s.ShopCode, alertType: alertType,
		expectedAmountVnd: expected, countedAmountVnd: counted, differenceVnd: diff,
		note: note, recipients: s.recipientsLocked(), createdAt: s.now(),
	}
	s.alerts = append(s.alerts, rec)
	log.Printf("[fakepay] discrepancy alert type=%s shift=%s diff=%d recipients=%v",
		alertType, shiftID, diff, rec.recipients)
	return rec
}

func (s *Store) listShifts(day string) []map[string]any {
	if strings.TrimSpace(day) == "" {
		day = s.shopDay(s.now())
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []map[string]any{}
	for _, sh := range s.shifts {
		if sh.shopCode != s.ShopCode {
			continue
		}
		if s.shopDay(sh.openedAt) != day {
			continue
		}
		out = append(out, shiftToJSON(sh))
	}
	return out
}

// RecordedHandoverDiff returns a small handover difference recorded at shift open (not reported).
func (s *Store) RecordedHandoverDiff(shiftID string) (int, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, sh := range s.shifts {
		if sh.id == shiftID && sh.recordedHandoverDiffVnd != nil {
			return *sh.recordedHandoverDiffVnd, true
		}
	}
	return 0, false
}

func (s *Store) listAlerts(day string) []map[string]any {
	if strings.TrimSpace(day) == "" {
		day = s.shopDay(s.now())
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []map[string]any{}
	for _, a := range s.alerts {
		if a.shopCode != s.ShopCode {
			continue
		}
		if s.shopDay(a.createdAt) != day {
			continue
		}
		out = append(out, alertToJSON(a))
	}
	return out
}

func shiftToJSON(sh *shiftRecord) map[string]any {
	var closedAt any
	if sh.closedAt != nil {
		closedAt = sh.closedAt.Format(time.RFC3339)
	} else {
		closedAt = nil
	}
	var counted any
	if sh.countedAmountVnd != nil {
		counted = *sh.countedAmountVnd
	} else {
		counted = nil
	}
	var note any
	if sh.note != nil {
		note = *sh.note
	} else {
		note = nil
	}
	collected := shiftCashCollected(sh)
	expected := sh.openingAmountVnd + collected
	var expectedJ, diffJ any
	if sh.status == "closed" && sh.expectedAmountVnd != nil {
		expectedJ = *sh.expectedAmountVnd
		diffJ = *sh.differenceVnd
	} else {
		expectedJ = expected
		diffJ = nil
	}
	return map[string]any{
		"id": sh.id, "shopCode": sh.shopCode, "staffName": sh.staffName,
		"openedAt": sh.openedAt.Format(time.RFC3339), "openingAmountVnd": sh.openingAmountVnd,
		"closedAt": closedAt, "countedAmountVnd": counted, "note": note, "status": sh.status,
		"cashCollectedVnd": collected, "expectedAmountVnd": expectedJ, "differenceVnd": diffJ,
	}
}

func cashEntryToJSON(e cashEntry) map[string]any {
	return map[string]any{
		"at": e.at.Format(time.RFC3339), "amountVnd": e.amountVnd,
		"source": e.source, "referenceId": e.referenceID,
	}
}

func alertToJSON(a *alertRecord) map[string]any {
	if a.skip != nil {
		return a.skip
	}
	var note any
	if a.note != nil {
		note = *a.note
	} else {
		note = nil
	}
	return map[string]any{
		"id": a.id, "shiftId": a.shiftID, "shopCode": a.shopCode, "type": a.alertType,
		"expectedAmountVnd": a.expectedAmountVnd, "countedAmountVnd": a.countedAmountVnd,
		"differenceVnd": a.differenceVnd, "note": note, "recipients": a.recipients,
		"createdAt": a.createdAt.Format(time.RFC3339),
	}
}

func (s *Store) broadcastShiftState() {
	st := s.getShiftState()
	b, _ := json.Marshal(st)
	s.mu.Lock()
	subs := append([]*sseWriter(nil), s.staffSubs...)
	s.mu.Unlock()
	for _, sse := range subs {
		sse.send("shift", string(b))
	}
}

func (s *Store) broadcastStaffAlert(alert map[string]any) {
	b, _ := json.Marshal(alert)
	s.mu.Lock()
	subs := append([]*sseWriter(nil), s.staffSubs...)
	s.mu.Unlock()
	for _, sse := range subs {
		sse.send("alert", string(b))
	}
}
