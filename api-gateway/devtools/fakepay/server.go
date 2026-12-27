package fakepay

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Server exposes fake payment HTTP handlers.
type Server struct {
	store    *Store
	stopOnce sync.Once
	stopCh   chan struct{}
	wg       sync.WaitGroup
}

// NewServer builds handlers around a store.
func NewServer(store *Store) *Server {
	s := &Server{store: store, stopCh: make(chan struct{})}
	s.wg.Add(1)
	go s.runDeviceOfflineTicker()
	return s
}

// Close stops background tasks such as the device offline ticker.
func (s *Server) Close() {
	s.stopOnce.Do(func() { close(s.stopCh) })
	s.wg.Wait()
}

func (s *Server) runDeviceOfflineTicker() {
	defer s.wg.Done()
	if s.store.usingFakeTime() {
		return
	}
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-s.stopCh:
			return
		case <-ticker.C:
			s.store.pollDeviceOffline()
		}
	}
}

// Handler returns the root HTTP handler.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("/pos/", s.handlePos)
	mux.HandleFunc("/staff/", s.handleStaff)
	mux.HandleFunc("/booth/", s.handleBooth)
	return mux
}

func (s *Server) requireGatewayHeaders(w http.ResponseWriter, r *http.Request) (deviceID, shopID string, ok bool) {
	deviceID = r.Header.Get("X-Device-Id")
	shopID = r.Header.Get("X-Shop-Id")
	if deviceID == "" || shopID == "" {
		writeError(w, http.StatusUnauthorized, "unauthorized_device", "missing gateway headers")
		return "", "", false
	}
	return deviceID, shopID, true
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"error": map[string]string{"code": code, "message": msg}})
}

func (s *Server) handlePos(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/pos/events" {
		s.posEvents(w, r)
		return
	}
	_, shop, ok := s.requireGatewayHeaders(w, r)
	if !ok {
		return
	}
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/pos/catalog":
		s.posCatalog(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/pos/status":
		s.posStatus(w, r)
	case r.Method == http.MethodPost && r.URL.Path == "/pos/orders":
		s.posCreateOrder(w, r, shop)
	case r.Method == http.MethodPost && r.URL.Path == "/pos/repeat-offers":
		s.repeatOffer(w, r)
	case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/pos/orders/"):
		s.posGetOrder(w, r, strings.TrimPrefix(r.URL.Path, "/pos/orders/"))
	case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/cash"):
		id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/pos/orders/"), "/cash")
		s.posSwitchCash(w, r, id)
	case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/renew"):
		id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/pos/orders/"), "/renew")
		s.posRenew(w, r, id)
	case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/leave"):
		id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/pos/orders/"), "/leave")
		s.posLeave(w, r, id)
	case r.Method == http.MethodPost && r.URL.Path == "/pos/device/heartbeat":
		s.posHeartbeat(w, r)
	default:
		writeError(w, http.StatusNotFound, "route_not_found", "not found")
	}
}

func (s *Server) handleStaff(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/staff/events" {
		s.staffEvents(w, r)
		return
	}
	if _, _, ok := s.requireGatewayHeaders(w, r); !ok {
		return
	}
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/staff/status":
		s.staffStatus(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/catalog":
		s.staffCatalog(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/orders":
		s.staffListOrders(w, r)
	case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/staff/orders/"):
		id := strings.TrimPrefix(r.URL.Path, "/staff/orders/")
		if strings.Contains(id, "/") {
			writeError(w, http.StatusNotFound, "route_not_found", "not found")
			return
		}
		s.staffGetOrder(w, r, id)
	case r.Method == http.MethodPost && r.URL.Path == "/staff/repeat-offers":
		s.repeatOffer(w, r)
	case r.Method == http.MethodPost && r.URL.Path == "/staff/tickets":
		s.staffManualTicket(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/shift":
		s.staffGetShift(w, r)
	case r.Method == http.MethodPost && r.URL.Path == "/staff/shift/open":
		s.staffOpenShift(w, r)
	case r.Method == http.MethodPost && r.URL.Path == "/staff/shift/close":
		s.staffCloseShift(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/shifts":
		s.staffListShifts(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/alerts":
		s.staffListAlerts(w, r)
	case r.URL.Path == "/staff/checklists" || strings.HasPrefix(r.URL.Path, "/staff/checklists/"):
		s.staffChecklists(w, r)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/addons":
		s.staffListAddons(w, r)
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/staff/addons/"):
		rest := strings.TrimPrefix(r.URL.Path, "/staff/addons/")
		switch {
		case strings.HasSuffix(rest, "/confirm-cash"):
			id := strings.TrimSuffix(rest, "/confirm-cash")
			s.staffConfirmAddonCash(w, r, id)
		case strings.HasSuffix(rest, "/cancel"):
			id := strings.TrimSuffix(rest, "/cancel")
			s.staffCancelAddon(w, r, id)
		case strings.HasSuffix(rest, "/show-qr"):
			id := strings.TrimSuffix(rest, "/show-qr")
			s.staffShowAddonQr(w, id)
		default:
			writeError(w, http.StatusNotFound, "route_not_found", "not found")
		}
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/staff/orders/"):
		rest := strings.TrimPrefix(r.URL.Path, "/staff/orders/")
		switch {
		case strings.HasSuffix(rest, "/confirm-cash"):
			id := strings.TrimSuffix(rest, "/confirm-cash")
			s.staffConfirmCash(w, r, id)
		case strings.HasSuffix(rest, "/issue-ticket"):
			id := strings.TrimSuffix(rest, "/issue-ticket")
			s.staffIssueTicket(w, r, id)
		case strings.HasSuffix(rest, "/resolve"):
			id := strings.TrimSuffix(rest, "/resolve")
			s.staffResolve(w, r, id)
		case strings.HasSuffix(rest, "/cancel"):
			id := strings.TrimSuffix(rest, "/cancel")
			s.staffCancel(w, r, id)
		case strings.HasSuffix(rest, "/reopen-ticket"):
			id := strings.TrimSuffix(rest, "/reopen-ticket")
			s.staffReopenTicket(w, r, id)
		case strings.HasSuffix(rest, "/reveal-pin"):
			id := strings.TrimSuffix(rest, "/reveal-pin")
			s.staffRevealPin(w, r, id)
		default:
			writeError(w, http.StatusNotFound, "route_not_found", "not found")
		}
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/staff/devices/") && strings.HasSuffix(r.URL.Path, "/reset"):
		id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/staff/devices/"), "/reset")
		s.staffResetDevice(w, r, id)
	case r.Method == http.MethodGet && r.URL.Path == "/staff/unmatched-payments":
		// Bank orders here pay themselves, so money never arrives without an order.
		writeJSON(w, http.StatusOK, map[string]any{"payments": []any{}})
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/staff/unmatched-payments/"):
		writeError(w, http.StatusNotFound, "payment_not_found", "payment not found")
	case r.Method == http.MethodGet && r.URL.Path == "/staff/devices":
		s.staffListDevices(w, r)
	default:
		writeError(w, http.StatusNotFound, "route_not_found", "not found")
	}
}

func (s *Server) posCatalog(w http.ResponseWriter, r *http.Request) {
	cat, err := s.store.Catalog()
	if err != nil {
		writeError(w, 500, "internal", "catalog")
		return
	}
	writeJSON(w, http.StatusOK, cat)
}

func (s *Server) posStatus(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"queue":         nil,
		"paymentOnline": s.store.bankOnline,
		"serverTime":    s.store.now().Format(time.RFC3339),
	})
}

func (s *Server) staffStatus(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"queue":         nil,
		"paymentOnline": s.store.bankOnline,
		"serverTime":    s.store.now().Format(time.RFC3339),
		"shop":          map[string]string{"code": s.store.ShopCode, "name": s.store.ShopName},
	})
}

func (s *Server) staffCatalog(w http.ResponseWriter, r *http.Request) { s.posCatalog(w, r) }

func (s *Server) posCreateOrder(w http.ResponseWriter, r *http.Request, shop string) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return
	}
	method, _ := body["method"].(string)
	if method == "bank" && !s.store.bankOnline {
		writeError(w, 503, "payment_offline", "bank offline")
		return
	}
	deviceID := r.Header.Get("X-Device-Id")
	rec, err := s.store.createOrder(deviceID, shop, body, method)
	if err != nil {
		writeRepeatError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, rec.posJSON)
	s.store.broadcastPosOrder(deviceID, rec.posJSON)
	s.store.broadcastStaffOrder(rec.staffJSON)
}

func (s *Server) repeatOffer(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || !ticketCode.MatchString(body.Code) {
		writeError(w, http.StatusBadRequest, "invalid_request", "code must be 6 digits")
		return
	}
	offer, err := s.store.repeatOffer(r.Header.Get("X-Device-Id"), body.Code)
	if err != nil {
		writeRepeatError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, offer)
}

// writeRepeatError answers for a discount code that was refused, or for a request that is not valid.
func writeRepeatError(w http.ResponseWriter, err error) {
	var tooMany *TooManyAttemptsError
	switch {
	case errors.As(err, &tooMany):
		w.Header().Set("Retry-After", strconv.Itoa(tooMany.WaitSec))
		writeError(w, http.StatusTooManyRequests, "too_many_attempts", err.Error())
	case errors.Is(err, ErrRepeatCodeNotUsable):
		writeError(w, http.StatusNotFound, "repeat_code_not_usable", err.Error())
	default:
		writeError(w, http.StatusBadRequest, "invalid_request", err.Error())
	}
}

func (s *Server) posGetOrder(w http.ResponseWriter, r *http.Request, id string) {
	rec, ok := s.store.getOrder(id)
	if !ok {
		writeError(w, 404, "order_not_found", "not found")
		return
	}
	writeJSON(w, http.StatusOK, rec.posJSON)
}

func (s *Server) posSwitchCash(w http.ResponseWriter, r *http.Request, id string) {
	rec, err := s.store.setStatus(id, "awaiting_cash", "cash")
	if err != nil {
		writeError(w, 404, "order_not_found", "not found")
		return
	}
	writeJSON(w, http.StatusOK, rec.posJSON)
	s.store.broadcastPosOrder(rec.deviceID, rec.posJSON)
	s.store.broadcastStaffOrder(rec.staffJSON)
}

func (s *Server) posRenew(w http.ResponseWriter, r *http.Request, id string) {
	rec, err := s.store.renewOrder(id)
	if err != nil {
		writeError(w, 404, "order_not_found", "not found")
		return
	}
	writeJSON(w, http.StatusOK, rec.posJSON)
}

func (s *Server) posLeave(w http.ResponseWriter, r *http.Request, id string) {
	w.WriteHeader(http.StatusNoContent)
	_, _ = io.Copy(io.Discard, r.Body)
	_ = id
}

func (s *Server) posHeartbeat(w http.ResponseWriter, r *http.Request) {
	var hb map[string]any
	_ = json.NewDecoder(r.Body).Decode(&hb)
	deviceID := r.Header.Get("X-Device-Id")
	s.store.recordHeartbeat(deviceID, hb)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) staffListOrders(w http.ResponseWriter, r *http.Request) {
	orders := s.store.listStaffOrders(r.URL.Query().Get("day"))
	writeJSON(w, http.StatusOK, map[string]any{"orders": orders})
}

func (s *Server) staffGetOrder(w http.ResponseWriter, r *http.Request, id string) {
	rec, ok := s.store.getOrder(id)
	if !ok {
		writeError(w, 404, "order_not_found", "not found")
		return
	}
	writeJSON(w, http.StatusOK, rec.staffJSON)
}

func (s *Server) staffConfirmCash(w http.ResponseWriter, r *http.Request, id string) {
	handover, order, err := s.store.confirmCash(id)
	if err != nil {
		if errors.Is(err, ErrNoOpenShift) {
			writeError(w, 409, "no_open_shift", err.Error())
			return
		}
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"order": order, "handover": handover})
}

func decodeNote(w http.ResponseWriter, r *http.Request) (string, bool) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return "", false
	}
	note, _ := body["note"].(string)
	if strings.TrimSpace(note) == "" {
		writeError(w, 400, "invalid_request", "note required")
		return "", false
	}
	return note, true
}

func (s *Server) staffIssueTicket(w http.ResponseWriter, r *http.Request, id string) {
	note, ok := decodeNote(w, r)
	if !ok {
		return
	}
	handover, order, err := s.store.issueTicket(id, note)
	if err != nil {
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"order": order, "handover": handover})
}

func (s *Server) staffResolve(w http.ResponseWriter, r *http.Request, id string) {
	note, ok := decodeNote(w, r)
	if !ok {
		return
	}
	order, err := s.store.resolveOrder(id, note)
	if err != nil {
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) staffCancel(w http.ResponseWriter, r *http.Request, id string) {
	note, ok := decodeNote(w, r)
	if !ok {
		return
	}
	order, err := s.store.cancelOrder(id, note)
	if err != nil {
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) staffManualTicket(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return
	}
	method := "cash"
	if asked, sent := body["method"]; sent {
		method, _ = asked.(string)
	}
	if method != "cash" && method != "bank" {
		writeError(w, 400, "invalid_request", "method must be cash or bank")
		return
	}
	if code, sent := body["repeatCode"]; sent {
		if text, _ := code.(string); !ticketCode.MatchString(text) {
			writeError(w, 400, "invalid_request", "repeatCode must be 6 digits")
			return
		}
	}
	if method == "bank" && !s.store.bankOnline {
		writeError(w, 503, "payment_offline", "bank offline")
		return
	}
	handover, order, err := s.store.createManualTicket(r.Header.Get("X-Device-Id"), method, body)
	if errors.Is(err, ErrNoOpenShift) {
		writeError(w, 409, "no_open_shift", err.Error())
		return
	}
	if err != nil {
		writeRepeatError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"order": order, "handover": handover})
}

func (s *Server) staffGetShift(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.store.getShiftState())
}

func (s *Server) staffOpenShift(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return
	}
	name, _ := body["staffName"].(string)
	amtF, _ := body["openingAmountVnd"].(float64)
	shift, err := s.store.openShift(name, int(amtF))
	if err != nil {
		if errors.Is(err, ErrShiftAlreadyOpen) {
			writeError(w, 409, "shift_already_open", err.Error())
			return
		}
		writeError(w, 400, "invalid_request", err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, shift)
}

func (s *Server) staffCloseShift(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return
	}
	amtF, _ := body["countedAmountVnd"].(float64)
	var note *string
	if v, ok := body["note"].(string); ok {
		note = &v
	} else {
		note = nil
	}
	result, err := s.store.closeShift(int(amtF), note)
	if err != nil {
		if errors.Is(err, ErrNoOpenShift) {
			writeError(w, 409, "no_open_shift", err.Error())
			return
		}
		writeError(w, 400, "invalid_request", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) staffListShifts(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"shifts": s.store.listShifts(r.URL.Query().Get("day"))})
}

func (s *Server) staffListAlerts(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"alerts": s.store.listAlerts(r.URL.Query().Get("day"))})
}

func (s *Server) staffListAddons(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"orders": s.store.listAddons(r.URL.Query().Get("day"))})
}

func (s *Server) staffConfirmAddonCash(w http.ResponseWriter, r *http.Request, id string) {
	order, err := s.store.confirmAddonCash(id)
	if err != nil {
		if errors.Is(err, ErrNoOpenShift) {
			writeError(w, 409, "no_open_shift", err.Error())
			return
		}
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) staffShowAddonQr(w http.ResponseWriter, id string) {
	order, err := s.store.showAddonQr(id)
	if err != nil {
		if errors.Is(err, ErrOrderNotFound) {
			writeError(w, http.StatusNotFound, "order_not_found", err.Error())
			return
		}
		writeError(w, http.StatusConflict, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func decodeAddonCancel(w http.ResponseWriter, r *http.Request) (string, bool) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return "", false
	}
	reason, _ := body["reason"].(string)
	if strings.TrimSpace(reason) == "" {
		writeError(w, 400, "invalid_request", "reason required")
		return "", false
	}
	return reason, true
}

func (s *Server) staffCancelAddon(w http.ResponseWriter, r *http.Request, id string) {
	reason, ok := decodeAddonCancel(w, r)
	if !ok {
		return
	}
	order, err := s.store.cancelAddon(id, reason)
	if err != nil {
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) handleBooth(w http.ResponseWriter, r *http.Request) {
	deviceID, _, ok := s.requireGatewayHeaders(w, r)
	if !ok {
		return
	}
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/booth/catalog":
		s.boothCatalog(w, r, deviceID)
	case r.Method == http.MethodPost && r.URL.Path == "/booth/addons":
		s.boothCreateAddon(w, r, deviceID)
	case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/booth/addons/"):
		id := strings.TrimPrefix(r.URL.Path, "/booth/addons/")
		s.boothGetAddon(w, r, deviceID, id)
	case r.Method == http.MethodPost && r.URL.Path == "/booth/tickets/redeem":
		s.boothRedeem(w, r, deviceID)
	case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/booth/sessions/"):
		s.boothSession(w, r, deviceID, strings.TrimPrefix(r.URL.Path, "/booth/sessions/"))
	default:
		writeError(w, http.StatusNotFound, "route_not_found", "not found")
	}
}

func (s *Server) boothCatalog(w http.ResponseWriter, r *http.Request, deviceID string) {
	if _, ok := s.store.boothNumber(deviceID); !ok {
		writeError(w, http.StatusForbidden, "unknown_booth", ErrUnknownBooth.Error())
		return
	}
	cat, err := s.store.AddonCatalog()
	if err != nil {
		writeError(w, 500, "internal", "catalog")
		return
	}
	writeJSON(w, http.StatusOK, cat)
}

func (s *Server) boothCreateAddon(w http.ResponseWriter, r *http.Request, deviceID string) {
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, 400, "invalid_request", "bad json")
		return
	}
	order, err := s.store.createAddonOrder(deviceID, body)
	switch {
	case err == nil:
	case errors.Is(err, ErrUnknownBooth):
		writeError(w, http.StatusForbidden, "unknown_booth", err.Error())
		return
	case errors.Is(err, ErrSessionNotFound):
		writeError(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	case errors.Is(err, ErrReshootPaid):
		writeError(w, http.StatusConflict, "invalid_state", err.Error())
		return
	default:
		writeError(w, http.StatusBadRequest, "invalid_request", err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, order)
}

func (s *Server) boothGetAddon(w http.ResponseWriter, r *http.Request, deviceID, id string) {
	if _, ok := s.store.boothNumber(deviceID); !ok {
		writeError(w, http.StatusForbidden, "unknown_booth", ErrUnknownBooth.Error())
		return
	}
	order, ok := s.store.getAddonForDevice(id, deviceID)
	if !ok {
		writeError(w, 404, "order_not_found", "not found")
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func (s *Server) boothRedeem(w http.ResponseWriter, r *http.Request, deviceID string) {
	booth, ok := s.store.boothNumber(deviceID)
	if !ok {
		writeError(w, http.StatusForbidden, "unknown_booth", ErrUnknownBooth.Error())
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || !ticketCode.MatchString(body.Code) {
		writeError(w, http.StatusBadRequest, "invalid_request", "code must be 6 digits")
		return
	}
	session, err := s.store.redeemTicket(deviceID, booth, body.Code)
	var tooMany *TooManyAttemptsError
	switch {
	case errors.As(err, &tooMany):
		w.Header().Set("Retry-After", strconv.Itoa(tooMany.WaitSec))
		writeError(w, http.StatusTooManyRequests, "too_many_attempts", err.Error())
	case errors.Is(err, ErrReshootNotPaid):
		writeError(w, http.StatusConflict, "reshoot_not_paid", err.Error())
	case errors.Is(err, ErrOtherBooth):
		writeError(w, http.StatusConflict, "other_booth", err.Error())
	case err != nil:
		writeError(w, http.StatusNotFound, "ticket_not_usable", "this code cannot be used")
	default:
		writeJSON(w, http.StatusOK, session)
	}
}

func (s *Server) boothSession(w http.ResponseWriter, _ *http.Request, deviceID, id string) {
	if _, ok := s.store.boothNumber(deviceID); !ok {
		writeError(w, http.StatusForbidden, "unknown_booth", ErrUnknownBooth.Error())
		return
	}
	state, err := s.store.sessionState(deviceID, id)
	if err != nil {
		writeError(w, http.StatusNotFound, "session_not_found", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, state)
}

func (s *Server) staffReopenTicket(w http.ResponseWriter, r *http.Request, id string) {
	note, ok := decodeNote(w, r)
	if !ok {
		return
	}
	handover, order, err := s.store.reopenTicket(id, note)
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, map[string]any{"order": order, "handover": handover})
	case errors.Is(err, ErrNoOpenShift):
		writeError(w, http.StatusConflict, "no_open_shift", err.Error())
	case errors.Is(err, ErrDiscountTaken):
		writeError(w, http.StatusConflict, "discount_taken", err.Error())
	default:
		writeError(w, http.StatusConflict, "invalid_state", err.Error())
	}
}

func (s *Server) staffRevealPin(w http.ResponseWriter, r *http.Request, id string) {
	h, err := s.store.revealPin(id)
	if err != nil {
		writeError(w, 409, "invalid_state", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, h)
}

func (s *Server) staffResetDevice(w http.ResponseWriter, r *http.Request, id string) {
	s.store.resetDevice(id)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) staffListDevices(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"devices": s.store.listDevices()})
}

func (s *Server) posEvents(w http.ResponseWriter, r *http.Request) {
	deviceID, _, ok := s.requireGatewayHeaders(w, r)
	if !ok {
		return
	}
	sse, ok := newSSE(w)
	if !ok {
		writeError(w, 500, "internal", "no flush")
		return
	}
	s.store.addPosSub(deviceID, sse)
	defer s.store.removePosSub(deviceID, sse)
	ticker := time.NewTicker(s.ssePingInterval())
	defer ticker.Stop()
	for {
		select {
		case <-r.Context().Done():
			sse.close()
			return
		case <-ticker.C:
			sse.ping()
		}
	}
}

func (s *Server) staffEvents(w http.ResponseWriter, r *http.Request) {
	if _, _, ok := s.requireGatewayHeaders(w, r); !ok {
		return
	}
	sse, ok := newSSE(w)
	if !ok {
		writeError(w, 500, "internal", "no flush")
		return
	}
	s.store.addStaffSub(sse)
	defer s.store.removeStaffSub(sse)
	ticker := time.NewTicker(s.ssePingInterval())
	defer ticker.Stop()
	for {
		select {
		case <-r.Context().Done():
			sse.close()
			return
		case <-ticker.C:
			sse.ping()
		}
	}
}

func (s *Server) ssePingInterval() time.Duration {
	if s.store.usingFakeTime() {
		return 50 * time.Millisecond
	}
	return 15 * time.Second
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func orderDeviceID(order map[string]any) string {
	if v, ok := order["deviceId"].(string); ok {
		return v
	}
	return ""
}

func orderPosView(st *Store, id string) map[string]any {
	rec, ok := st.getOrder(id)
	if !ok {
		return nil
	}
	return rec.posJSON
}
