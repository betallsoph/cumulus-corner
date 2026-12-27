package fakepay

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

type addonRecord struct {
	id              string
	boothNumber     int
	deviceID        string
	items           []map[string]any
	totalVnd        int
	paymentMethod   string
	status          string
	cancelReason    *string
	printState      string
	digitalUnlocked bool
	createdAt       time.Time
	paidAt          *time.Time
	bankExpiresAt   time.Time
	sessionID       string
	isReshoot       bool
	shots           float64
}

func (s *Store) addonPriceTable() (map[string]map[string]any, error) {
	cat, err := s.AddonCatalog()
	if err != nil {
		return nil, err
	}
	raw, _ := cat["items"].([]any)
	table := make(map[string]map[string]any)
	for _, row := range raw {
		m, _ := row.(map[string]any)
		id, _ := m["id"].(string)
		if id != "" {
			table[id] = m
		}
	}
	return table, nil
}

func (s *Store) createAddonOrder(deviceID string, body map[string]any) (map[string]any, error) {
	booth, ok := s.boothNumber(deviceID)
	if !ok {
		return nil, ErrUnknownBooth
	}
	prices, err := s.addonPriceTable()
	if err != nil {
		return nil, err
	}
	rawItems, _ := body["items"].([]any)
	if len(rawItems) == 0 {
		return nil, errors.New("invalid request")
	}
	sessionID, _ := body["sessionId"].(string)
	shots := 0.0
	lineItems := make([]map[string]any, 0, len(rawItems))
	total := 0
	for _, row := range rawItems {
		m, _ := row.(map[string]any)
		id, _ := m["id"].(string)
		qtyF, _ := m["quantity"].(float64)
		qty := int(qtyF)
		if qty < 1 {
			return nil, errors.New("invalid request")
		}
		def, ok := prices[id]
		if !ok {
			return nil, errors.New("unknown item")
		}
		maxF, _ := def["maxPerOrder"].(float64)
		max := int(maxF)
		if max > 0 && qty > max {
			return nil, errors.New("invalid quantity")
		}
		if more, ok := def["shots"].(float64); ok {
			shots = more
		}
		priceF, _ := def["priceVnd"].(float64)
		price := int(priceF)
		amount := price * qty
		lineItems = append(lineItems, map[string]any{
			"id": id, "quantity": qty, "amountVnd": amount,
		})
		total += amount
	}
	if total < 1 {
		return nil, errors.New("invalid request")
	}
	isReshoot := shots > 0
	if isReshoot && (len(rawItems) != 1 || sessionID == "") {
		return nil, errors.New("a reshoot is ordered alone and needs a session")
	}
	now := s.now()
	s.mu.Lock()
	if sessionID != "" && !s.isSessionOfLocked(deviceID, sessionID) {
		s.mu.Unlock()
		return nil, ErrSessionNotFound
	}
	if sessionID != "" {
		if err := s.dropUnpaidLocked(sessionID, isReshoot); err != nil {
			s.mu.Unlock()
			return nil, err
		}
		if isReshoot {
			session := s.sessionOfLocked(deviceID, sessionID)
			session.isAway, session.returnedAt = true, time.Time{}
		}
	}
	s.addonSeq++
	id := fmt.Sprintf("addon-%d", s.addonSeq)
	rec := &addonRecord{
		id: id, boothNumber: booth, deviceID: deviceID, items: lineItems,
		totalVnd: total, paymentMethod: "cash", status: "awaiting_cash",
		printState: "none", digitalUnlocked: false, createdAt: now,
		sessionID: sessionID, isReshoot: isReshoot, shots: shots,
	}
	s.addons[id] = rec
	out := addonToJSON(rec)
	s.mu.Unlock()
	go s.broadcastStaffAddon(out)
	return out, nil
}

func (rec *addonRecord) isUnpaid() bool {
	return rec.status == "awaiting_cash" || rec.status == "awaiting_payment"
}

// showAddonQr puts a QR code on the counter's screen. The fake customer pays it a few seconds later.
// Unlike the real server, the code never gets too old here.
func (s *Store) showAddonQr(id string) (map[string]any, error) {
	s.mu.Lock()
	rec, ok := s.addons[id]
	if !ok || !rec.isUnpaid() {
		s.mu.Unlock()
		if !ok {
			return nil, ErrOrderNotFound
		}
		return nil, errors.New("already paid or cancelled")
	}
	isNew := rec.status == "awaiting_cash"
	if isNew {
		rec.status = "awaiting_payment"
		rec.paymentMethod = "qr"
		rec.bankExpiresAt = s.now().Add(10 * time.Minute)
	}
	out := addonToJSON(rec)
	s.mu.Unlock()
	if isNew {
		s.scheduleAddonAutoPay(id)
		go s.broadcastStaffAddon(out)
	}
	return out, nil
}

// dropUnpaidLocked cancels what the session ordered before and did not pay: the counter only sees
// the newest order of each kind. A session pays for one reshoot.
func (s *Store) dropUnpaidLocked(sessionID string, isReshoot bool) error {
	for _, rec := range s.addons {
		if rec.isReshoot != isReshoot || rec.sessionID != sessionID || rec.status == "cancelled" {
			continue
		}
		if rec.status == "paid" {
			if isReshoot {
				return ErrReshootPaid
			}
			continue
		}
		reason := "Khách đặt lại đơn khác"
		rec.status = "cancelled"
		rec.cancelReason = &reason
		go s.broadcastStaffAddon(addonToJSON(rec))
	}
	return nil
}

func (s *Store) scheduleAddonAutoPay(id string) {
	d := time.Duration(s.addonAutoPaySeconds()) * time.Second
	if s.usingFakeTime() {
		wake := s.now().Add(d)
		s.mu.Lock()
		s.pendingAutoPay = append(s.pendingAutoPay, pendingAutoPay{kind: "addon", id: id, wakeAt: wake})
		s.mu.Unlock()
		return
	}
	time.AfterFunc(d, func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		rec, ok := s.addons[id]
		if !ok || rec.status != "awaiting_payment" {
			return
		}
		_ = s.markAddonPaidLocked(rec)
	})
}

func (s *Store) markAddonPaidLocked(rec *addonRecord) error {
	now := s.now()
	rec.status = "paid"
	rec.paidAt = &now
	s.applyAddonFulfillmentLocked(rec)
	out := addonToJSON(rec)
	go s.broadcastStaffAddon(out)
	return nil
}

func (s *Store) applyAddonFulfillmentLocked(rec *addonRecord) {
	hasPrint := false
	hasDigital := false
	for _, it := range rec.items {
		id, _ := it["id"].(string)
		if id == "extra_print" {
			hasPrint = true
		}
		if id == "digital_upgrade" {
			hasDigital = true
		}
	}
	if hasPrint {
		rec.printState = "waiting_to_print"
	}
	if hasDigital {
		rec.digitalUnlocked = true
	}
}

func (s *Store) getAddon(id string) (map[string]any, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.addons[id]
	if !ok {
		return nil, false
	}
	return addonToJSON(rec), true
}

func (s *Store) getAddonForDevice(id, deviceID string) (map[string]any, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	rec, ok := s.addons[id]
	if !ok || rec.deviceID != deviceID {
		return nil, false
	}
	return addonToJSON(rec), true
}

func (s *Store) listAddons(day string) []map[string]any {
	if strings.TrimSpace(day) == "" {
		day = s.shopDay(s.now())
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]map[string]any, 0, len(s.addons))
	for _, rec := range s.addons {
		if s.shopDay(rec.createdAt) != day {
			continue
		}
		out = append(out, addonToJSON(rec))
	}
	return out
}

func (s *Store) confirmAddonCash(id string) (map[string]any, error) {
	s.mu.Lock()
	sh, err := s.requireOpenShiftLocked()
	if err != nil {
		s.mu.Unlock()
		return nil, err
	}
	rec, ok := s.addons[id]
	if !ok || !rec.isUnpaid() {
		s.mu.Unlock()
		return nil, errors.New("already paid or cancelled")
	}
	now := s.now()
	rec.status = "paid"
	rec.paymentMethod = "cash"
	rec.paidAt = &now
	s.applyAddonFulfillmentLocked(rec)
	s.addCashEntryLocked(sh, rec.totalVnd, "addon", id)
	out := addonToJSON(rec)
	s.mu.Unlock()
	go s.broadcastStaffAddon(out)
	return out, nil
}

func (s *Store) cancelAddon(id, reason string) (map[string]any, error) {
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return nil, errors.New("invalid request")
	}
	s.mu.Lock()
	rec, ok := s.addons[id]
	if !ok || !rec.isUnpaid() {
		s.mu.Unlock()
		return nil, errors.New("already paid or cancelled")
	}
	rec.status = "cancelled"
	rec.cancelReason = &reason
	out := addonToJSON(rec)
	s.mu.Unlock()
	go s.broadcastStaffAddon(out)
	return out, nil
}

func addonToJSON(rec *addonRecord) map[string]any {
	var cancel any
	if rec.cancelReason != nil {
		cancel = *rec.cancelReason
	} else {
		cancel = nil
	}
	var paidAt any
	if rec.paidAt != nil {
		paidAt = rec.paidAt.Format(time.RFC3339)
	} else {
		paidAt = nil
	}
	var sessionID any
	if rec.sessionID != "" {
		sessionID = rec.sessionID
	}
	code := strings.ToUpper(rec.id)
	var bank any
	if rec.status == "awaiting_payment" {
		bank = map[string]any{
			"qrPayload": "MOCK", "transferNote": code + " Cumulus",
			"expiresAt": rec.bankExpiresAt.Format(time.RFC3339),
		}
	}
	return map[string]any{
		"id": rec.id, "code": code, "bank": bank, "boothNumber": rec.boothNumber, "items": rec.items,
		"totalVnd": rec.totalVnd, "paymentMethod": rec.paymentMethod, "status": rec.status,
		"cancelReason": cancel, "printState": rec.printState, "digitalUnlocked": rec.digitalUnlocked,
		"createdAt": rec.createdAt.Format(time.RFC3339), "paidAt": paidAt,
		"sessionId": sessionID,
	}
}

func (s *Store) broadcastStaffAddon(order map[string]any) { s.broadcastStaff("addon", order) }

func (s *Store) broadcastStaff(event string, data map[string]any) {
	b, _ := json.Marshal(data)
	s.mu.Lock()
	subs := append([]*sseWriter(nil), s.staffSubs...)
	s.mu.Unlock()
	for _, sse := range subs {
		sse.send(event, string(b))
	}
}
