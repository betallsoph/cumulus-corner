package fakepay

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"
)

// The opening and closing checklists of shared-contracts/api/staff.md, section 8.5. This server has
// no printers, no cloud and no booths around it, so those items are green unless
// settings.checklists.silent names them.

var (
	// ErrChecklistItem is returned for a key that is not on the list.
	ErrChecklistItem = errors.New("this item is not on the list")
	// ErrChecklistNotReady is returned when an item still holds the list up.
	ErrChecklistNotReady = errors.New("some items are not done yet")
	// ErrChecklistState is returned when an item or the list cannot change this way.
	ErrChecklistState = errors.New("this cannot be done to the list now")
)

const (
	checklistOpening = "opening"
	checklistClosing = "closing"
	// boothExtra is how much longer than the package customers may stay before the booth counts as empty.
	boothExtra = 15 * time.Minute
)

type checklistMark struct {
	At        string  `json:"at"`
	StaffName *string `json:"staffName"`
	Note      *string `json:"note"`
}

type checklistItem struct {
	Key     string         `json:"key"`
	Check   string         `json:"check"`
	Subject *string        `json:"subject"`
	By      string         `json:"by"`
	State   string         `json:"state"`
	Reason  *string        `json:"reason"`
	Count   *int           `json:"count"`
	At      *string        `json:"at"`
	Skip    *string        `json:"skip"`
	Mark    *checklistMark `json:"mark"`
}

type checklist struct {
	Kind       string          `json:"kind"`
	Day        string          `json:"day"`
	CheckedAt  string          `json:"checkedAt"`
	Items      []checklistItem `json:"items"`
	Ready      bool            `json:"ready"`
	FinishedAt *string         `json:"finishedAt"`
	FinishedBy *string         `json:"finishedBy"`
}

// checklistRun is one list of one day: what staff ticked or skipped, or the whole list once finished.
type checklistRun struct {
	marks map[string]checklistItem
	done  *checklist
}

func ptr[T any](v T) *T { return &v }

func machineItem(check, id, subject string) checklistItem {
	it := checklistItem{Key: check, Check: check, By: "machine", State: "ok"}
	if id != "" {
		it.Key, it.Subject = check+":"+id, ptr(subject)
	}
	return it
}

func (it checklistItem) trouble(state, reason string) checklistItem {
	it.State, it.Reason = state, ptr(reason)
	return it
}

func personItem(check, id, subject string) checklistItem {
	it := machineItem(check, id, subject)
	it.By, it.State = "person", "todo"
	return it
}

// workingDayLocked begins at newDayAt, so closing after midnight still belongs to the evening before.
func (s *Store) workingDayLocked() (day string, from time.Time) {
	loc, err := time.LoadLocation("Asia/Ho_Chi_Minh")
	if err != nil {
		loc = time.UTC
	}
	late := clockOffset(s.settings.Checklists.NewDayAt)
	at := s.now().In(loc).Add(-late)
	midnight := time.Date(at.Year(), at.Month(), at.Day(), 0, 0, 0, 0, loc)
	return midnight.Format("2006-01-02"), midnight.Add(late)
}

func clockOffset(text string) time.Duration {
	at, err := time.Parse("15:04", text)
	if err != nil {
		return 0
	}
	return time.Duration(at.Hour())*time.Hour + time.Duration(at.Minute())*time.Minute
}

func (s *Store) checklistRunLocked(kind string) *checklistRun {
	day, _ := s.workingDayLocked()
	run := s.checklists[kind+" "+day]
	if run == nil {
		run = &checklistRun{marks: map[string]checklistItem{}}
		s.checklists[kind+" "+day] = run
	}
	return run
}

func (s *Store) boothsLocked() []string {
	seen := map[int]bool{}
	for _, n := range s.settings.BoothDevices {
		seen[n] = true
	}
	numbers := make([]int, 0, len(seen))
	for n := range seen {
		numbers = append(numbers, n)
	}
	sort.Ints(numbers)
	out := make([]string, len(numbers))
	for i, n := range numbers {
		out[i] = strconv.Itoa(n)
	}
	return out
}

// checksLocked is what a machine can see.
func (s *Store) checksLocked(kind string) []checklistItem {
	now := s.now()
	at := now.Format(time.RFC3339)
	_, from := s.workingDayLocked()
	var items []checklistItem
	if kind == checklistOpening {
		disk := machineItem("disk", "", "")
		disk.Count = ptr(120)
		internet, cloud, bank := machineItem("internet", "", ""), machineItem("cloud", "", ""), machineItem("bank", "", "")
		internet.At, cloud.At, bank.At = &at, &at, &at
		if !s.bankOnline {
			bank = machineItem("bank", "", "").trouble("off", "not_connected")
		}
		items = append(items, machineItem("database", "", ""), disk, internet, cloud, bank, machineItem("photos_sent", "", ""))
		printers := s.settings.Checklists.Printers
		if len(printers) == 0 {
			items = append(items, machineItem("printer", "", "").trouble("off", "not_connected"))
		} else if slices.Contains(s.settings.Checklists.Silent, "printer") {
			// Nobody knows the printers while their service is away.
			printers = nil
			items = append(items, machineItem("printer", "", ""))
		}
		for i, name := range printers {
			printer := machineItem("printer", fmt.Sprintf("may-%d", i+1), name)
			printer.Count = ptr(20)
			items = append(items, printer)
		}
		ids := make([]string, 0, len(s.settings.DeviceNames))
		for id := range s.settings.DeviceNames {
			ids = append(ids, id)
		}
		sort.Strings(ids)
		for _, id := range ids {
			ipad := machineItem("ipad", id, s.settings.DeviceNames[id])
			if d := s.devices[id]; d != nil && !d.lastBeat.IsZero() {
				ipad.At = ptr(d.lastBeat.Format(time.RFC3339))
			}
			if !deviceOnlineAt(s.devices[id], now) {
				ipad = ipad.trouble("problem", "ipad_offline")
			}
			items = append(items, ipad)
		}
		drawer := machineItem("drawer_open", "", "")
		if open := s.openShiftLocked(); open == nil {
			drawer = drawer.trouble("problem", "shift_not_open")
		} else {
			drawer.At = ptr(open.openedAt.Format(time.RFC3339))
			if open.openedAt.Before(from) {
				drawer = drawer.trouble("problem", "shift_left_open")
			}
		}
		items = append(items, drawer)
	} else {
		items = append(items, s.salesCheckLocked(now))
		for _, booth := range s.boothsLocked() {
			items = append(items, s.boothCheckLocked(booth, now))
		}
		items = append(items, s.ordersCheckLocked(), machineItem("prints_waiting", "", ""), machineItem("photos_sent", "", ""))
		drawer := machineItem("drawer_closed", "", "")
		if open := s.openShiftLocked(); open != nil {
			drawer.At = ptr(open.openedAt.Format(time.RFC3339))
			drawer = drawer.trouble("problem", "shift_still_open")
		} else if last := s.lastClosedLocked(); last == nil || last.closedAt.Before(from) {
			drawer = drawer.trouble("problem", "shift_not_counted")
		} else {
			drawer.At = ptr(last.closedAt.Format(time.RFC3339))
		}
		items = append(items, drawer)
	}
	for i, it := range items {
		if slices.Contains(s.settings.Checklists.Silent, it.Check) {
			items[i] = it.trouble("problem", "no_answer")
			items[i].Count = nil
		}
	}
	return items
}

func (s *Store) salesCheckLocked(now time.Time) checklistItem {
	busy := 0
	for _, d := range s.devices {
		if deviceOnlineAt(d, now) && slices.Contains([]string{"package", "info", "payment", "cash"}, d.screen) {
			busy++
		}
	}
	it := machineItem("ticket_sales", "", "")
	if busy > 0 {
		it = it.trouble("waiting", "customer_buying")
		it.Count = &busy
	}
	return it
}

func (s *Store) boothCheckLocked(booth string, now time.Time) checklistItem {
	it := machineItem("booth_empty", booth, booth)
	var last *sessionRecord
	for _, session := range s.sessions {
		if strconv.Itoa(s.settings.BoothDevices[session.deviceID]) == booth && (last == nil || session.usedAt.After(last.usedAt)) {
			last = session
		}
	}
	if last != nil && now.Before(last.usedAt.Add(s.packageTime(fmt.Sprint(last.json["packageId"]))+boothExtra)) {
		it = it.trouble("waiting", "customer_in_booth")
		it.At = ptr(last.usedAt.Format(time.RFC3339))
	}
	return it
}

// packageTime is how long the customers of a package may stay in the booth.
func (s *Store) packageTime(id string) time.Duration {
	cat, err := s.Catalog()
	if err != nil {
		return 0
	}
	packages, _ := cat["packages"].([]any)
	for _, p := range packages {
		pkg, _ := p.(map[string]any)
		minutes, _ := pkg["minutes"].(map[string]any)
		if total, ok := minutes["total"].(float64); ok && pkg["id"] == id {
			return time.Duration(total * float64(time.Minute))
		}
	}
	return 0
}

func (s *Store) ordersCheckLocked() checklistItem {
	count := 0
	waits := func(status any) bool { return status == "awaiting_payment" || status == "awaiting_cash" }
	for _, o := range s.orders {
		if waits(o.staffJSON["status"]) {
			count++
		}
	}
	for _, a := range s.addons {
		if waits(a.status) {
			count++
		}
	}
	it := machineItem("orders_waiting", "", "")
	if count > 0 {
		it = it.trouble("waiting", "orders_waiting")
		it.Count = &count
	}
	return it
}

// checklistItemsLocked puts together what the machine sees, what staff have to do and what they pressed.
func (s *Store) checklistItemsLocked(kind string, marks map[string]checklistItem) []checklistItem {
	items := s.checksLocked(kind)
	skipped := func(key string) bool { return marks[key].State == "skipped" }
	booths := s.boothsLocked()
	var printers []string
	for _, it := range items {
		if it.Check == "printer" && it.Subject != nil {
			printers = append(printers, idOf(it.Key))
			if it.State == "ok" || !skipped(it.Key) {
				items = append(items, personItem("test_print", idOf(it.Key), *it.Subject))
			}
		}
	}
	for _, booth := range booths {
		if kind == checklistOpening {
			items = append(items, personItem("test_shot", booth, booth))
		} else {
			items = append(items, personItem("clean_booth", booth, booth))
		}
	}
	if kind == checklistClosing {
		items = append(items, personItem("switch_off", "", ""))
	}

	// The last booth and the last printer have to work, or there is nothing to open with.
	canRest := func(id string, ids []string, checks ...string) bool {
		return slices.ContainsFunc(ids, func(other string) bool {
			return other != id && !slices.ContainsFunc(checks, func(check string) bool { return skipped(check + ":" + other) })
		})
	}
	skipOf := func(it checklistItem) *string {
		switch it.Check {
		case "internet", "bank":
			return ptr("cash_only")
		case "cloud":
			return ptr("send_later")
		case "photos_sent":
			if kind == checklistOpening {
				return ptr("send_later")
			}
			return ptr("tomorrow")
		case "ipad":
			return ptr("out_of_use")
		case "printer", "test_print":
			if canRest(idOf(it.Key), printers, "printer", "test_print") {
				return ptr("out_of_use")
			}
		case "test_shot":
			if canRest(idOf(it.Key), booths, "test_shot") {
				return ptr("out_of_use")
			}
		}
		return nil
	}
	offline := slices.ContainsFunc(items, func(it checklistItem) bool { return it.Check == "internet" && it.State == "problem" })
	for i, it := range items {
		if it.State == "ok" || it.State == "off" {
			continue
		}
		mark, pressed := marks[it.Key]
		if !pressed && offline && slices.Contains([]string{"cloud", "bank", "photos_sent"}, it.Check) {
			// Skipping the internet lets what waits for it pass too.
			mark, pressed = marks["internet"]
		}
		items[i].Skip = skipOf(it)
		if !pressed {
			continue
		}
		items[i].State, items[i].Mark = mark.State, mark.Mark
		if mark.State == "ok" {
			items[i].Skip = nil
		} else if mark.Key == it.Key {
			items[i].Skip = mark.Skip
		}
	}
	return items
}

func idOf(key string) string {
	_, id, _ := strings.Cut(key, ":")
	return id
}

func isDone(it checklistItem) bool {
	return it.State == "ok" || it.State == "off" || it.State == "skipped"
}

func (s *Store) checklistLocked(kind string) checklist {
	run := s.checklistRunLocked(kind)
	if run.done != nil {
		return *run.done
	}
	day, _ := s.workingDayLocked()
	items := s.checklistItemsLocked(kind, run.marks)
	return checklist{
		Kind: kind, Day: day, CheckedAt: s.now().Format(time.RFC3339), Items: items,
		Ready: !slices.ContainsFunc(items, func(it checklistItem) bool { return !isDone(it) }),
	}
}

func (s *Store) getChecklist(kind string) checklist {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.checklistLocked(kind)
}

func (s *Store) checklistsTodayLocked() map[string]any {
	day, from := s.workingDayLocked()
	set := s.settings.Checklists
	at := func(clock string) time.Time {
		begin, late := clockOffset(set.NewDayAt), clockOffset(clock)
		if late < begin {
			late += 24 * time.Hour
		}
		return from.Add(late - begin)
	}
	done := func(kind string) map[string]any {
		list := s.checklists[kind+" "+day]
		if list == nil || list.done == nil {
			return map[string]any{"finishedAt": nil, "finishedBy": nil}
		}
		return map[string]any{"finishedAt": list.done.FinishedAt, "finishedBy": list.done.FinishedBy}
	}
	closes := at(set.ClosesAt)
	return map[string]any{
		"day":          day,
		"opensAt":      at(set.OpensAt).UTC().Format(time.RFC3339),
		"closingDueAt": closes.Add(-time.Duration(set.ClosingMinutesBefore) * time.Minute).UTC().Format(time.RFC3339),
		"closesAt":     closes.UTC().Format(time.RFC3339),
		"opening":      done(checklistOpening),
		"closing":      done(checklistClosing),
	}
}

func (s *Store) checklistsToday() map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.checklistsTodayLocked()
}

// changeChecklist runs one press of a button and tells the boards.
func (s *Store) changeChecklist(kind string, work func(run *checklistRun, list checklist) error) (checklist, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := work(s.checklistRunLocked(kind), s.checklistLocked(kind)); err != nil {
		return checklist{}, err
	}
	go s.broadcastStaff("checklists", s.checklistsTodayLocked())
	return s.checklistLocked(kind), nil
}

func (l checklist) item(key string) (checklistItem, error) {
	if l.FinishedAt != nil {
		return checklistItem{}, ErrChecklistState
	}
	for _, it := range l.Items {
		if it.Key == key {
			return it, nil
		}
	}
	return checklistItem{}, ErrChecklistItem
}

func (s *Store) tickChecklist(kind, key string, done bool) (checklist, error) {
	return s.changeChecklist(kind, func(run *checklistRun, list checklist) error {
		it, err := list.item(key)
		if err != nil {
			return err
		}
		if done && it.By == "machine" {
			return ErrChecklistState
		}
		delete(run.marks, key)
		if done {
			it.State, it.Skip, it.Mark = "ok", nil, &checklistMark{At: s.now().Format(time.RFC3339)}
			run.marks[key] = it
		}
		return nil
	})
}

func (s *Store) skipChecklist(kind, key, staffName string, note *string) (checklist, error) {
	return s.changeChecklist(kind, func(run *checklistRun, list checklist) error {
		it, err := list.item(key)
		if err != nil || it.State == "skipped" {
			return err
		}
		if it.Skip == nil {
			return ErrChecklistState
		}
		it.State = "skipped"
		it.Mark = &checklistMark{At: s.now().Format(time.RFC3339), StaffName: &staffName, Note: note}
		run.marks[key] = it
		s.alertSeq++
		alert := map[string]any{
			"id": fmt.Sprintf("alert-%d", s.alertSeq), "shopCode": s.ShopCode, "type": "checklist_skip",
			"checklist": kind, "check": it.Check, "subject": it.Subject, "reason": it.Skip,
			"staffName": staffName, "note": note, "recipients": s.recipientsLocked(),
			"createdAt": s.now().Format(time.RFC3339),
		}
		s.alerts = append(s.alerts, &alertRecord{shopCode: s.ShopCode, createdAt: s.now(), skip: alert})
		go s.broadcastStaffAlert(alert)
		return nil
	})
}

func (s *Store) finishChecklist(kind, staffName string) (checklist, error) {
	return s.changeChecklist(kind, func(run *checklistRun, list checklist) error {
		if list.FinishedAt != nil {
			return ErrChecklistState
		}
		if !list.Ready {
			return ErrChecklistNotReady
		}
		list.FinishedAt, list.FinishedBy = &list.CheckedAt, &staffName
		run.done = &list
		return nil
	})
}

func (s *Store) restartChecklist(kind string) (checklist, error) {
	return s.changeChecklist(kind, func(run *checklistRun, _ checklist) error {
		if run.done == nil {
			return ErrChecklistState
		}
		*run = checklistRun{marks: map[string]checklistItem{}}
		return nil
	})
}

// staffChecklists serves everything below /staff/checklists.
func (s *Server) staffChecklists(w http.ResponseWriter, r *http.Request) {
	rest := strings.TrimPrefix(r.URL.Path, "/staff/checklists")
	if rest == "" && r.Method == http.MethodGet {
		writeJSON(w, http.StatusOK, s.store.checklistsToday())
		return
	}
	kind, action, _ := strings.Cut(strings.TrimPrefix(rest, "/"), "/")
	if kind != checklistOpening && kind != checklistClosing {
		writeError(w, http.StatusBadRequest, "invalid_request", "kind must be opening or closing")
		return
	}
	if r.Method == http.MethodGet && action == "" {
		writeJSON(w, http.StatusOK, s.store.getChecklist(kind))
		return
	}
	if r.Method != http.MethodPost || !slices.Contains([]string{"tick", "skip", "finish", "restart"}, action) {
		writeError(w, http.StatusNotFound, "route_not_found", "not found")
		return
	}
	var body struct {
		Key       string  `json:"key"`
		Done      *bool   `json:"done"`
		StaffName string  `json:"staffName"`
		Note      *string `json:"note"`
	}
	// "restart" sends nothing.
	_ = json.NewDecoder(r.Body).Decode(&body)
	name := strings.TrimSpace(body.StaffName)
	bad := map[string]bool{
		"tick":   body.Key == "" || body.Done == nil,
		"skip":   body.Key == "" || name == "",
		"finish": name == "",
	}
	if bad[action] {
		writeError(w, http.StatusBadRequest, "invalid_request", "a field is missing")
		return
	}
	var list checklist
	var err error
	switch action {
	case "tick":
		list, err = s.store.tickChecklist(kind, body.Key, *body.Done)
	case "skip":
		if body.Note != nil && strings.TrimSpace(*body.Note) == "" {
			body.Note = nil
		}
		list, err = s.store.skipChecklist(kind, body.Key, name, body.Note)
	case "finish":
		list, err = s.store.finishChecklist(kind, name)
	case "restart":
		list, err = s.store.restartChecklist(kind)
	}
	switch {
	case errors.Is(err, ErrChecklistItem):
		writeError(w, http.StatusNotFound, "checklist_item_not_found", err.Error())
	case errors.Is(err, ErrChecklistNotReady):
		writeError(w, http.StatusConflict, "checklist_not_ready", err.Error())
	case err != nil:
		writeError(w, http.StatusConflict, "invalid_state", err.Error())
	default:
		writeJSON(w, http.StatusOK, list)
	}
}
