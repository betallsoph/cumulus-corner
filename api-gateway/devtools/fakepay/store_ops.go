package fakepay

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

func (s *Store) createOrder(deviceID, shop string, req map[string]any, method string) (*orderRecord, error) {
	pkgID, _ := req["packageId"].(string)
	cat, err := s.Catalog()
	if err != nil {
		return nil, err
	}
	pkgs, _ := cat["packages"].([]any)
	var price float64
	for _, p := range pkgs {
		m, _ := p.(map[string]any)
		if m["id"] == pkgID {
			price, _ = m["priceVnd"].(float64)
		}
	}
	if price == 0 {
		return nil, errors.New("unknown package")
	}
	now := s.now()
	id := fmt.Sprintf("ord-%d", now.UnixNano())
	code := s.nextCode()
	status := "awaiting_payment"
	if method == "cash" {
		status = "awaiting_cash"
	}
	expires := now.Add(30 * time.Minute)
	people, _ := req["people"].(float64)
	lang, _ := req["lang"].(string)
	pos := map[string]any{
		"id": id, "code": code, "status": status, "method": method,
		"packageId": pkgID, "people": int(people), "amountVnd": int(price),
		"lang": lang, "zaloPhone": req["zaloPhone"],
		"createdAt": now.Format(time.RFC3339), "expiresAt": expires.Format(time.RFC3339),
		"bank": nil, "ticket": nil,
	}
	if method == "bank" {
		pos["bank"] = map[string]any{
			"qrPayload": "MOCK", "transferNote": code + " Cumulus",
			"expiresAt": now.Add(10 * time.Minute).Format(time.RFC3339),
		}
	}
	staff := map[string]any{
		"id": id, "code": code, "shopCode": shop, "source": "ipad", "deviceId": deviceID,
		"status": status, "method": method, "packageId": pkgID, "people": int(people),
		"amountVnd": int(price), "lang": lang, "zaloPhone": req["zaloPhone"], "zalo": "none",
		"createdAt": now.Format(time.RFC3339), "expiresAt": expires.Format(time.RFC3339),
		"payments": []any{}, "ticket": nil,
		"needsAction": status == "awaiting_cash", "needsActionReason": nil,
		"history": []any{map[string]any{"at": now.Format(time.RFC3339), "action": "created", "note": nil, "by": nil}},
	}
	if status == "awaiting_cash" {
		staff["needsActionReason"] = "awaiting_cash"
	}
	rec := &orderRecord{posJSON: pos, staffJSON: staff, deviceID: deviceID}
	s.mu.Lock()
	s.orders[id] = rec
	s.mu.Unlock()
	if method == "bank" {
		go s.scheduleAutoPay(id)
	}
	return rec, nil
}

func (s *Store) scheduleAutoPay(id string) {
	time.Sleep(time.Duration(s.AutoPaySeconds) * time.Second)
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok || rec.posJSON["status"] != "awaiting_payment" {
		return
	}
	s.issueTicketLocked(rec)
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
	payments := []any{map[string]any{"amountVnd": rec.posJSON["amountVnd"], "at": now.Format(time.RFC3339), "ref": "AUTO"}}
	rec.staffJSON["payments"] = payments
	go s.broadcastPosOrder(rec.deviceID, rec.posJSON)
	go s.broadcastStaffOrder(rec.staffJSON)
	return nil
}

func (s *Store) getOrder(id string) (*orderRecord, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	return rec, ok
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
	return rec, nil
}

func (s *Store) renewOrder(id string) (*orderRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok {
		return nil, errors.New("missing")
	}
	if rec.posJSON["ticket"] != nil {
		return rec, nil
	}
	now := s.now()
	rec.posJSON["status"] = "awaiting_payment"
	rec.posJSON["method"] = "bank"
	rec.posJSON["bank"] = map[string]any{
		"qrPayload": "MOCK", "transferNote": rec.posJSON["code"].(string) + " Cumulus",
		"expiresAt": now.Add(10 * time.Minute).Format(time.RFC3339),
	}
	return rec, nil
}

func (s *Store) confirmCash(id string) (map[string]any, map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.orders[id]
	if !ok || rec.staffJSON["status"] != "awaiting_cash" {
		return nil, nil, errors.New("not awaiting cash")
	}
	pin, err := randomPin()
	if err != nil {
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
	handover := map[string]any{
		"orderId": id, "code": rec.posJSON["code"], "queueNumber": queue, "pin": pin, "expiresAt": exp.Format(time.RFC3339),
	}
	return handover, rec.staffJSON, nil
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

func (s *Store) listStaffOrders() []map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]map[string]any, 0, len(s.orders))
	for _, rec := range s.orders {
		out = append(out, cloneMap(rec.staffJSON))
	}
	return out
}

func (s *Store) recordHeartbeat(deviceID string, hb map[string]any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d := s.devices[deviceID]
	if d == nil {
		d = &deviceRecord{id: deviceID, name: deviceID}
		s.devices[deviceID] = d
	}
	d.lastBeat = s.now()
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
}

func (s *Store) listDevices() []map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []map[string]any{}
	for _, d := range s.devices {
		out = append(out, map[string]any{
			"id": d.id, "name": d.name, "online": true, "lastSeenAt": d.lastBeat.Format(time.RFC3339),
			"screen": d.screen, "lang": d.lang, "orderId": nullStr(d.orderID), "orderCode": nullStr(d.orderCode),
			"build": d.build, "resetPending": d.resetPending,
		})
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
	sub, ok := s.posSubs[id]
	s.mu.Unlock()
	payload, _ := json.Marshal(map[string]string{"reason": "staff"})
	for _, sse := range sub {
		sse.send("reset", string(payload))
	}
	_ = ok
}

func (s *Store) addPosSub(deviceID string, sse *sseWriter) {
	s.mu.Lock()
	s.posSubs[deviceID] = append(s.posSubs[deviceID], sse)
	s.mu.Unlock()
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
