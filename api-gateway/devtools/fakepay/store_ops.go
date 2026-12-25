package fakepay

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

func (s *Store) packagePrice(pkgID string) (int, error) {
	cat, err := s.Catalog()
	if err != nil {
		return 0, err
	}
	pkgs, _ := cat["packages"].([]any)
	for _, p := range pkgs {
		m, _ := p.(map[string]any)
		if price, _ := m["priceVnd"].(float64); m["id"] == pkgID && price > 0 {
			return int(price), nil
		}
	}
	return 0, errors.New("unknown package")
}

func mockBank(code string, now time.Time) map[string]any {
	return map[string]any{
		"qrPayload": "MOCK", "transferNote": code + " Cumulus",
		"expiresAt": now.Add(10 * time.Minute).Format(time.RFC3339),
	}
}

func (s *Store) createOrder(deviceID, shop string, req map[string]any, method string) (*orderRecord, error) {
	pkgID, _ := req["packageId"].(string)
	price, err := s.packagePrice(pkgID)
	if err != nil {
		return nil, err
	}
	percentOff, err := s.repeatPercentOff()
	if err != nil {
		return nil, err
	}
	now := s.now()
	id := fmt.Sprintf("ord-%d", now.UnixNano())
	s.mu.Lock()
	amount := price
	if repeatCode, _ := req["repeatCode"].(string); repeatCode != "" {
		used, err := s.checkRepeatCodeLocked(deviceID, repeatCode)
		if err != nil {
			s.mu.Unlock()
			return nil, err
		}
		amount = repeatPrice(amount, percentOff)
		s.holdRepeatDiscountLocked(used, id)
	}
	code := s.nextCodeLocked()
	status := "awaiting_payment"
	if method == "cash" {
		status = "awaiting_cash"
	}
	expires := now.Add(30 * time.Minute)
	people, _ := req["people"].(float64)
	lang, _ := req["lang"].(string)
	pos := map[string]any{
		"id": id, "code": code, "status": status, "method": method,
		"packageId": pkgID, "people": int(people), "amountVnd": amount, "discountVnd": price - amount,
		"lang": lang, "zaloPhone": req["zaloPhone"],
		"createdAt": now.Format(time.RFC3339), "expiresAt": expires.Format(time.RFC3339),
		"bank": nil, "ticket": nil,
	}
	if method == "bank" {
		pos["bank"] = mockBank(code, now)
	}
	staff := map[string]any{
		"id": id, "code": code, "shopCode": shop, "source": "ipad", "deviceId": deviceID,
		"status": status, "method": method, "packageId": pkgID, "people": int(people),
		"amountVnd": amount, "discountVnd": price - amount,
		"lang": lang, "zaloPhone": req["zaloPhone"], "zalo": "none",
		"createdAt": now.Format(time.RFC3339), "expiresAt": expires.Format(time.RFC3339),
		"bank": nil, "payments": []any{}, "ticket": nil,
		"needsAction": status == "awaiting_cash", "needsActionReason": nil,
		"history": []any{map[string]any{"at": now.Format(time.RFC3339), "action": "created", "note": nil, "by": nil}},
	}
	if status == "awaiting_cash" {
		staff["needsActionReason"] = "awaiting_cash"
	}
	rec := &orderRecord{posJSON: pos, staffJSON: staff, deviceID: deviceID}
	s.orders[id] = rec
	s.mu.Unlock()
	if method == "bank" {
		go s.scheduleAutoPay(id)
	}
	return rec, nil
}

func (s *Store) scheduleAutoPay(id string) {
	d := time.Duration(s.AutoPaySeconds) * time.Second
	if s.usingFakeTime() {
		wake := s.now().Add(d)
		s.mu.Lock()
		s.pendingAutoPay = append(s.pendingAutoPay, pendingAutoPay{kind: "order", id: id, wakeAt: wake})
		s.mu.Unlock()
		return
	}
	time.Sleep(d)
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok || rec.posJSON["status"] != "awaiting_payment" {
		return
	}
	_ = s.payByTransferLocked(rec)
}

func (s *Store) runDueAutoPays() {
	if !s.usingFakeTime() {
		return
	}
	now := s.now()
	s.mu.Lock()
	var remain []pendingAutoPay
	var fire []pendingAutoPay
	for _, p := range s.pendingAutoPay {
		if !now.Before(p.wakeAt) {
			fire = append(fire, p)
		} else {
			remain = append(remain, p)
		}
	}
	s.pendingAutoPay = remain
	s.mu.Unlock()
	for _, p := range fire {
		s.mu.Lock()
		switch p.kind {
		case "addon":
			rec, ok := s.addons[p.id]
			if !ok || rec.status != "awaiting_payment" {
				s.mu.Unlock()
				continue
			}
			_ = s.markAddonPaidLocked(rec)
		default:
			rec, ok := s.orders[p.id]
			if !ok || rec.posJSON["status"] != "awaiting_payment" {
				s.mu.Unlock()
				continue
			}
			_ = s.payByTransferLocked(rec)
		}
		s.mu.Unlock()
	}
}

// payByTransferLocked does what a bank report of the right amount does in the real service.
func (s *Store) payByTransferLocked(rec *orderRecord) error {
	at := s.now().Format(time.RFC3339)
	rec.staffJSON["payments"] = []any{map[string]any{"amountVnd": rec.staffJSON["amountVnd"], "at": at, "ref": "AUTO"}}
	history, _ := rec.staffJSON["history"].([]any)
	for _, action := range []string{"payment", "ticket_issued"} {
		history = append(history, map[string]any{"at": at, "action": action, "note": nil, "by": nil})
	}
	rec.staffJSON["history"] = history
	return s.issueTicketLocked(rec)
}

func (s *Store) issueTicketLocked(rec *orderRecord) error {
	pin, err := randomPin()
	if err != nil {
		return err
	}
	now := s.now()
	queue := s.nextQueue()
	exp := now.Add(45 * time.Minute)
	ticketStaff := map[string]any{
		"queueNumber": queue, "issuedAt": now.Format(time.RFC3339), "expiresAt": exp.Format(time.RFC3339),
	}
	ticketPos := map[string]any{
		"queueNumber": queue, "pin": pin, "issuedAt": now.Format(time.RFC3339), "expiresAt": exp.Format(time.RFC3339),
	}
	s.pins[rec.posJSON["id"].(string)] = pin
	rec.posJSON["status"] = "paid"
	rec.posJSON["ticket"] = ticketPos
	rec.staffJSON["status"] = "paid"
	rec.staffJSON["ticket"] = ticketStaff
	rec.staffJSON["needsAction"] = false
	rec.staffJSON["needsActionReason"] = nil
	rec.staffJSON["bank"] = nil
	go s.broadcastPosOrder(rec.deviceID, cloneMap(rec.posJSON))
	go s.broadcastStaffOrder(cloneMap(rec.staffJSON))
	return nil
}

func (s *Store) getOrder(id string) (*orderRecord, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok {
		return nil, false
	}
	return &orderRecord{
		posJSON:   cloneMap(rec.posJSON),
		staffJSON: cloneMap(rec.staffJSON),
		deviceID:  rec.deviceID,
	}, true
}

func (s *Store) setStatus(id, status, method string) (*orderRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok {
		return nil, errors.New("missing")
	}
	rec.posJSON["status"] = status
	rec.posJSON["method"] = method
	rec.staffJSON["status"] = status
	rec.staffJSON["method"] = method
	if status == "awaiting_cash" {
		rec.staffJSON["needsAction"] = true
		rec.staffJSON["needsActionReason"] = "awaiting_cash"
	} else {
		rec.staffJSON["needsAction"] = false
		rec.staffJSON["needsActionReason"] = nil
	}
	return rec, nil
}

func (s *Store) renewOrder(id string) (*orderRecord, error) {
	s.mu.Lock()
	rec, ok := s.orders[id]
	if !ok {
		s.mu.Unlock()
		return nil, errors.New("missing")
	}
	if rec.posJSON["ticket"] != nil {
		out := snapshotOrder(rec)
		s.mu.Unlock()
		return out, nil
	}
	now := s.now()
	rec.posJSON["status"] = "awaiting_payment"
	rec.posJSON["method"] = "bank"
	rec.posJSON["bank"] = mockBank(rec.posJSON["code"].(string), now)
	rec.staffJSON["status"] = "awaiting_payment"
	rec.staffJSON["method"] = "bank"
	orderID := rec.posJSON["id"].(string)
	out := snapshotOrder(rec)
	s.mu.Unlock()
	go s.scheduleAutoPay(orderID)
	return out, nil
}

func (s *Store) confirmCash(id string) (map[string]any, map[string]any, error) {
	s.mu.Lock()
	sh, err := s.requireOpenShiftLocked()
	if err != nil {
		s.mu.Unlock()
		return nil, nil, err
	}
	rec, ok := s.orders[id]
	if !ok || rec.staffJSON["status"] != "awaiting_cash" {
		s.mu.Unlock()
		return nil, nil, errors.New("not awaiting cash")
	}
	pin, err := randomPin()
	if err != nil {
		s.mu.Unlock()
		return nil, nil, err
	}
	now := s.now()
	queue := s.nextQueue()
	exp := now.Add(45 * time.Minute)
	s.pins[id] = pin
	ticketStaff := map[string]any{"queueNumber": queue, "issuedAt": now.Format(time.RFC3339), "expiresAt": exp.Format(time.RFC3339)}
	ticketPos := map[string]any{"queueNumber": queue, "pin": pin, "issuedAt": now.Format(time.RFC3339), "expiresAt": exp.Format(time.RFC3339)}
	rec.staffJSON["status"] = "paid"
	rec.staffJSON["ticket"] = ticketStaff
	rec.staffJSON["needsAction"] = false
	rec.staffJSON["needsActionReason"] = nil
	rec.posJSON["status"] = "paid"
	rec.posJSON["ticket"] = ticketPos
	amt, _ := rec.staffJSON["amountVnd"].(int)
	if amtF, ok := rec.staffJSON["amountVnd"].(float64); ok {
		amt = int(amtF)
	}
	s.addCashEntryLocked(sh, amt, "ticket_order", id)
	handover := map[string]any{
		"orderId": id, "code": rec.posJSON["code"], "queueNumber": queue, "pin": pin, "expiresAt": exp.Format(time.RFC3339),
	}
	deviceID := rec.deviceID
	posSnap := cloneMap(rec.posJSON)
	staffSnap := cloneMap(rec.staffJSON)
	s.mu.Unlock()
	s.broadcastPosOrder(deviceID, posSnap)
	s.broadcastStaffOrder(staffSnap)
	return handover, staffSnap, nil
}

func (s *Store) revealPin(id string) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok || rec.staffJSON["ticket"] == nil {
		return nil, errors.New("no ticket")
	}
	pin, ok := s.pins[id]
	if !ok {
		return nil, errors.New("no pin")
	}
	ticket := rec.staffJSON["ticket"].(map[string]any)
	return map[string]any{
		"orderId": id, "code": rec.posJSON["code"], "queueNumber": ticket["queueNumber"],
		"pin": pin, "expiresAt": ticket["expiresAt"],
	}, nil
}

func (s *Store) listStaffOrders(day string) []map[string]any {
	loc, err := time.LoadLocation("Asia/Ho_Chi_Minh")
	if err != nil {
		loc = time.UTC
	}
	if strings.TrimSpace(day) == "" {
		day = s.now().In(loc).Format("2006-01-02")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]map[string]any, 0, len(s.orders))
	for _, rec := range s.orders {
		created, _ := rec.staffJSON["createdAt"].(string)
		t, err := time.Parse(time.RFC3339, created)
		if err != nil {
			continue
		}
		if t.In(loc).Format("2006-01-02") != day {
			continue
		}
		out = append(out, cloneMap(rec.staffJSON))
	}
	return out
}

type deviceSignal struct {
	screen  string
	lang    string
	orderID string
	build   string
	online  bool
}

func deviceSignalAt(d *deviceRecord, at time.Time) deviceSignal {
	return deviceSignal{
		screen:  d.screen,
		lang:    d.lang,
		orderID: d.orderID,
		build:   d.build,
		online:  deviceOnlineAt(d, at),
	}
}

func (s *Store) recordHeartbeat(deviceID string, hb map[string]any) {
	s.mu.Lock()
	now := s.now()
	d := s.devices[deviceID]
	created := d == nil
	var before deviceSignal
	if !created {
		before = deviceSignalAt(d, now)
	}
	if created {
		d = &deviceRecord{id: deviceID, name: deviceID}
		s.devices[deviceID] = d
	}
	if scr, ok := hb["screen"].(string); ok {
		d.screen = scr
	}
	if lang, ok := hb["lang"].(string); ok {
		d.lang = lang
	}
	if build, ok := hb["build"].(string); ok {
		d.build = build
	}
	if oid, ok := hb["orderId"].(string); ok {
		d.orderID = oid
	}
	d.lastBeat = now
	after := deviceSignalAt(d, now)
	d.lastTickOnline = after.online
	changed := created || before != after
	s.mu.Unlock()
	if changed {
		s.broadcastStaffDevice(deviceID)
	}
}

// pollDeviceOffline notifies staff when a device crosses from online to offline.
func (s *Store) pollDeviceOffline() {
	s.mu.Lock()
	now := s.now()
	var ids []string
	for id, d := range s.devices {
		was := d.lastTickOnline
		is := deviceOnlineAt(d, now)
		d.lastTickOnline = is
		if was && !is {
			ids = append(ids, id)
		}
	}
	s.mu.Unlock()
	for _, id := range ids {
		s.broadcastStaffDevice(id)
	}
}

func (s *Store) listDevices() []map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []map[string]any{}
	now := s.now()
	for _, d := range s.devices {
		out = append(out, deviceJSON(d, now))
	}
	return out
}

func nullStr(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func (s *Store) resetDevice(id string) {
	s.mu.Lock()
	if d := s.devices[id]; d != nil {
		d.resetPending = true
	}
	subs := append([]*sseWriter(nil), s.posSubs[id]...)
	s.mu.Unlock()
	payload, _ := json.Marshal(map[string]string{"reason": "staff"})
	for _, sse := range subs {
		sse.send("reset", string(payload))
	}
	s.broadcastStaffDevice(id)
}

func (s *Store) addPosSub(deviceID string, sse *sseWriter) {
	s.mu.Lock()
	s.posSubs[deviceID] = append(s.posSubs[deviceID], sse)
	s.mu.Unlock()
	s.flushPosLiveHello(deviceID, sse)
}

func (s *Store) removePosSub(deviceID string, sse *sseWriter) {
	s.mu.Lock()
	defer s.mu.Unlock()
	list := s.posSubs[deviceID]
	for i, w := range list {
		if w == sse {
			s.posSubs[deviceID] = append(list[:i], list[i+1:]...)
			break
		}
	}
}

func (s *Store) addStaffSub(sse *sseWriter) {
	s.mu.Lock()
	s.staffSubs = append(s.staffSubs, sse)
	s.mu.Unlock()
	s.flushStaffLiveHello(sse)
}

func (s *Store) removeStaffSub(sse *sseWriter) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i, w := range s.staffSubs {
		if w == sse {
			s.staffSubs = append(s.staffSubs[:i], s.staffSubs[i+1:]...)
			break
		}
	}
}

func (s *Store) broadcastPosOrder(deviceID string, order map[string]any) {
	b, _ := json.Marshal(order)
	s.mu.Lock()
	subs := append([]*sseWriter(nil), s.posSubs[deviceID]...)
	s.mu.Unlock()
	for _, sse := range subs {
		sse.send("order", string(b))
	}
}

func (s *Store) broadcastStaffOrder(order map[string]any) {
	b, _ := json.Marshal(order)
	s.mu.Lock()
	subs := append([]*sseWriter(nil), s.staffSubs...)
	s.mu.Unlock()
	for _, sse := range subs {
		sse.send("order", string(b))
	}
}

func cloneMap(in map[string]any) map[string]any {
	out := make(map[string]any, len(in))
	for k, v := range in {
		out[k] = v
	}
	return out
}

func snapshotOrder(rec *orderRecord) *orderRecord {
	return &orderRecord{
		posJSON:   cloneMap(rec.posJSON),
		staffJSON: cloneMap(rec.staffJSON),
		deviceID:  rec.deviceID,
	}
}

func (s *Store) posStatusPayload() map[string]any {
	return map[string]any{
		"queue":         nil,
		"paymentOnline": s.bankOnline,
		"serverTime":    s.now().Format(time.RFC3339),
	}
}

func (s *Store) staffStatusPayload() map[string]any {
	return map[string]any{
		"queue":         nil,
		"paymentOnline": s.bankOnline,
		"serverTime":    s.now().Format(time.RFC3339),
		"shop":          map[string]string{"code": s.ShopCode, "name": s.ShopName},
	}
}

func (s *Store) flushPosLiveHello(deviceID string, sse *sseWriter) {
	st, _ := json.Marshal(s.posStatusPayload())
	sse.send("status", string(st))
	s.mu.Lock()
	d := s.devices[deviceID]
	if d != nil && d.resetPending {
		payload, _ := json.Marshal(map[string]string{"reason": "staff"})
		s.mu.Unlock()
		sse.send("reset", string(payload))
		return
	}
	s.mu.Unlock()
}

func (s *Store) flushStaffLiveHello(sse *sseWriter) {
	st, _ := json.Marshal(s.staffStatusPayload())
	sse.send("status", string(st))
	shift, _ := json.Marshal(s.getShiftState())
	sse.send("shift", string(shift))
	lists, _ := json.Marshal(s.checklistsToday())
	sse.send("checklists", string(lists))
	for _, snap := range s.listDevices() {
		b, _ := json.Marshal(snap)
		sse.send("device", string(b))
	}
}

func (s *Store) broadcastStaffDevice(id string) {
	s.mu.Lock()
	devs := s.listDevicesLocked()
	subs := append([]*sseWriter(nil), s.staffSubs...)
	s.mu.Unlock()
	var snap map[string]any
	for _, d := range devs {
		if d["id"] == id {
			snap = d
			break
		}
	}
	if snap == nil {
		return
	}
	b, _ := json.Marshal(snap)
	for _, sse := range subs {
		sse.send("device", string(b))
	}
}

func deviceJSON(d *deviceRecord, at time.Time) map[string]any {
	lastSeen := ""
	if !d.lastBeat.IsZero() {
		lastSeen = d.lastBeat.Format(time.RFC3339)
	}
	return map[string]any{
		"id": d.id, "name": d.name, "online": deviceOnlineAt(d, at), "lastSeenAt": lastSeen,
		"screen": d.screen, "lang": d.lang, "orderId": nullStr(d.orderID), "orderCode": nullStr(d.orderCode),
		"build": d.build, "resetPending": d.resetPending,
	}
}

func (s *Store) listDevicesLocked() []map[string]any {
	out := []map[string]any{}
	now := s.now()
	for _, d := range s.devices {
		out = append(out, deviceJSON(d, now))
	}
	return out
}

func (s *Store) issueTicket(id string, note string) (map[string]any, map[string]any, error) {
	s.mu.Lock()
	rec, ok := s.orders[id]
	if !ok {
		s.mu.Unlock()
		return nil, nil, errors.New("missing")
	}
	st, _ := rec.staffJSON["status"].(string)
	if rec.staffJSON["ticket"] != nil || (st != "paid_late" && st != "wrong_amount") {
		s.mu.Unlock()
		return nil, nil, errors.New("conflict")
	}
	at := s.now().Format(time.RFC3339)
	rec.staffJSON["history"] = append(rec.staffJSON["history"].([]any), map[string]any{
		"at": at, "action": "ticket_issued", "note": note, "by": "staff-board",
	})
	if err := s.issueTicketLocked(rec); err != nil {
		s.mu.Unlock()
		return nil, nil, err
	}
	handover := map[string]any{
		"orderId": id, "code": rec.posJSON["code"], "queueNumber": rec.posJSON["ticket"].(map[string]any)["queueNumber"],
		"pin": rec.posJSON["ticket"].(map[string]any)["pin"], "expiresAt": rec.posJSON["ticket"].(map[string]any)["expiresAt"],
	}
	order := cloneMap(rec.staffJSON)
	s.mu.Unlock()
	return handover, order, nil
}

func (s *Store) resolveOrder(id, note string) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	na, _ := rec.staffJSON["needsAction"].(bool)
	if !ok || !na {
		return nil, errors.New("conflict")
	}
	st, _ := rec.staffJSON["status"].(string)
	if st != "duplicate" && !(st == "wrong_amount" && rec.staffJSON["ticket"] != nil) {
		return nil, errors.New("conflict")
	}
	rec.staffJSON["needsAction"] = false
	rec.staffJSON["needsActionReason"] = nil
	rec.staffJSON["history"] = append(rec.staffJSON["history"].([]any), map[string]any{
		"at": s.now().Format(time.RFC3339), "action": "resolved", "note": note, "by": "staff-board",
	})
	out := cloneMap(rec.staffJSON)
	go s.broadcastStaffOrder(out)
	return out, nil
}

func (s *Store) cancelOrder(id, note string) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok || rec.staffJSON["ticket"] != nil {
		return nil, errors.New("conflict")
	}
	st, _ := rec.staffJSON["status"].(string)
	if st == "expired" || st == "cancelled" {
		return nil, errors.New("conflict")
	}
	rec.posJSON["status"] = "cancelled"
	rec.staffJSON["status"] = "cancelled"
	rec.staffJSON["needsAction"] = false
	rec.staffJSON["needsActionReason"] = nil
	rec.staffJSON["bank"] = nil
	rec.staffJSON["history"] = append(rec.staffJSON["history"].([]any), map[string]any{
		"at": s.now().Format(time.RFC3339), "action": "cancelled", "note": note, "by": "staff-board",
	})
	out := cloneMap(rec.staffJSON)
	go s.broadcastPosOrder(rec.deviceID, cloneMap(rec.posJSON))
	go s.broadcastStaffOrder(out)
	return out, nil
}

// createManualTicket sells a ticket at the counter. Cash brings the ticket at once and needs an open
// shift. A transfer waits for the money like an iPad order, and there is no handover yet.
func (s *Store) createManualTicket(deviceID, method string, body map[string]any) (handover, order map[string]any, err error) {
	pkgID, _ := body["packageId"].(string)
	people, _ := body["people"].(float64)
	price, err := s.packagePrice(pkgID)
	if err != nil {
		return nil, nil, err
	}
	percentOff, err := s.repeatPercentOff()
	if err != nil {
		return nil, nil, err
	}
	now := s.now()
	s.mu.Lock()
	defer s.mu.Unlock()
	id := fmt.Sprintf("manual-%d", len(s.orders)+1)
	amount := price
	used := ""
	if repeatCode, _ := body["repeatCode"].(string); repeatCode != "" {
		if used, err = s.checkRepeatCodeLocked(deviceID, repeatCode); err != nil {
			return nil, nil, err
		}
		amount = repeatPrice(price, percentOff)
	}
	var sh *shiftRecord
	if method == "cash" {
		if sh, err = s.requireOpenShiftLocked(); err != nil {
			return nil, nil, err
		}
	}
	if used != "" {
		s.holdRepeatDiscountLocked(used, id)
	}
	code := s.nextCodeLocked()
	var bank any
	status := "paid"
	if method == "bank" {
		bank = mockBank(code, now)
		status = "awaiting_payment"
	}
	created, expires := now.Format(time.RFC3339), now.Add(30*time.Minute).Format(time.RFC3339)
	rec := &orderRecord{
		staffJSON: map[string]any{
			"id": id, "code": code, "shopCode": s.ShopCode, "source": "manual", "deviceId": nil,
			"status": status, "method": method, "packageId": pkgID, "people": int(people),
			"amountVnd": amount, "discountVnd": price - amount, "lang": "vi", "zaloPhone": nil, "zalo": "none",
			"createdAt": created, "expiresAt": expires,
			"bank": bank, "payments": []any{}, "ticket": nil,
			"needsAction": false, "needsActionReason": nil,
			"history": []any{map[string]any{"at": created, "action": "created", "note": body["note"], "by": "staff-board"}},
		},
		posJSON: map[string]any{
			"id": id, "code": code, "status": status, "method": method,
			"packageId": pkgID, "people": int(people), "amountVnd": amount, "discountVnd": price - amount,
			"lang": "vi", "zaloPhone": nil, "createdAt": created, "expiresAt": expires, "bank": bank, "ticket": nil,
		},
	}
	s.orders[id] = rec
	if method == "bank" {
		order = cloneMap(rec.staffJSON)
		go s.broadcastStaffOrder(order)
		go s.scheduleAutoPay(id)
		return nil, order, nil
	}
	s.addCashEntryLocked(sh, amount, "manual_ticket", id)
	if err := s.issueTicketLocked(rec); err != nil {
		return nil, nil, err
	}
	ticket := rec.posJSON["ticket"].(map[string]any)
	return map[string]any{
		"orderId": id, "code": code, "queueNumber": ticket["queueNumber"],
		"pin": ticket["pin"], "expiresAt": ticket["expiresAt"],
	}, cloneMap(rec.staffJSON), nil
}

func (s *Store) logsSafe() bool {
	for _, rec := range s.orders {
		st, _ := json.Marshal(rec.staffJSON)
		if strings.Contains(string(st), `"pin"`) && !strings.Contains(string(st), `"pin_revealed"`) {
			// staff ticket has no pin field by design
		}
		_, hasPin := s.pins[rec.posJSON["id"].(string)]
		if hasPin && strings.Contains(string(st), s.pins[rec.posJSON["id"].(string)]) {
			return false
		}
	}
	return true
}
