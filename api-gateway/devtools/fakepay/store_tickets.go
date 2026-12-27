package fakepay

import (
	"errors"
	"fmt"
	"math"
	"regexp"
	"time"
)

const (
	redeemResend  = 2 * time.Minute
	redeemMaxTry  = 5
	redeemLockFor = 5 * time.Minute
)

var ticketCode = regexp.MustCompile(`^[0-9]{6}$`)

// ErrTicketNotUsable covers wrong, used and expired codes alike.
var ErrTicketNotUsable = errors.New("ticket_not_usable")

// TooManyAttemptsError says how long the booth must wait.
type TooManyAttemptsError struct{ WaitSec int }

func (e *TooManyAttemptsError) Error() string {
	return fmt.Sprintf("too many wrong codes, wait %d seconds", e.WaitSec)
}

type sessionRecord struct {
	deviceID string
	usedAt   time.Time
	json     map[string]any
	// The customers ordered more photos and went to the counter.
	isAway     bool
	returnedAt time.Time
}

type reopenedSession struct {
	deviceID string
	at       time.Time
}

type boothGuard struct {
	wrong       int
	lockedUntil time.Time
}

func (g *boothGuard) wait(now time.Time) error {
	return &TooManyAttemptsError{WaitSec: int(math.Ceil(g.lockedUntil.Sub(now).Seconds()))}
}

// redeemTicket trades a 6-digit code for a photo session, like the real payment service.
func (s *Store) redeemTicket(deviceID string, booth int, code string) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	guard := s.guards[deviceID]
	if guard == nil {
		guard = &boothGuard{}
		s.guards[deviceID] = guard
	}
	if now.Before(guard.lockedUntil) {
		return nil, guard.wait(now)
	}
	for id, pin := range s.pins {
		if pin != code {
			continue
		}
		if used, ok := s.sessions[id]; ok {
			if used.isAway || now.Sub(used.returnedAt) < redeemResend {
				return s.comeBackLocked(used, guard, deviceID)
			}
			if used.deviceID == deviceID && now.Sub(used.usedAt) < redeemResend {
				guard.wrong = 0
				return used.json, nil
			}
			continue
		}
		rec := s.orders[id]
		ticket, _ := rec.staffJSON["ticket"].(map[string]any)
		expires, err := time.Parse(time.RFC3339, fmt.Sprint(ticket["expiresAt"]))
		if err != nil || !now.Before(expires) {
			continue
		}
		s.sessionSeq++
		session := map[string]any{
			"sessionId": fmt.Sprintf("session-%d", s.sessionSeq),
			"packageId": rec.posJSON["packageId"], "people": rec.posJSON["people"], "lang": rec.posJSON["lang"],
			"queueNumber": ticket["queueNumber"], "startedAt": now.Format(time.RFC3339),
			"resume": nil,
		}
		s.sessions[id] = &sessionRecord{deviceID: deviceID, usedAt: now, json: session}
		guard.wrong = 0
		used := cloneMap(ticket)
		used["usedAt"] = now.Format(time.RFC3339)
		used["usedByBooth"] = booth
		rec.staffJSON["ticket"] = used
		go s.broadcastStaffOrder(cloneMap(rec.staffJSON))
		return session, nil
	}
	guard.wrong++
	if guard.wrong < redeemMaxTry {
		return nil, ErrTicketNotUsable
	}
	guard.wrong = 0
	guard.lockedUntil = now.Add(redeemLockFor)
	go s.broadcastStaff("booth_lock", map[string]any{
		"boothNumber": booth, "lockedUntil": guard.lockedUntil.Format(time.RFC3339),
	})
	return nil, guard.wait(now)
}

// comeBackLocked opens the session again for customers who paid for more photos at the counter.
func (s *Store) comeBackLocked(session *sessionRecord, guard *boothGuard, deviceID string) (map[string]any, error) {
	if session.deviceID != deviceID {
		return nil, ErrOtherBooth
	}
	shots := 0.0
	for _, rec := range s.addons {
		if !rec.isReshoot || rec.sessionID != session.json["sessionId"] || rec.status == "cancelled" {
			continue
		}
		if rec.status != "paid" {
			return nil, ErrReshootNotPaid
		}
		shots = rec.shots
	}
	if session.isAway {
		session.isAway, session.returnedAt = false, s.now()
	}
	guard.wrong = 0
	back := cloneMap(session.json)
	back["resume"] = map[string]any{"reshootShots": shots}
	return back, nil
}

// reopenTicket gives a used ticket a new code after a booth broke down, like the real payment service.
// It does not ask the printer: nothing here knows which session a sheet belongs to.
func (s *Store) reopenTicket(id, note string) (handover, order map[string]any, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	shift, err := s.requireOpenShiftLocked()
	if err != nil {
		return nil, nil, err
	}
	now := s.now()
	session := s.sessions[id]
	if session == nil || s.shopDay(session.usedAt) != s.shopDay(now) {
		return nil, nil, ErrTicketNotUsed
	}
	if holder := s.orders[s.repeatOrders[id]]; holder != nil && holder.staffJSON["status"] != "cancelled" {
		return nil, nil, ErrDiscountTaken
	}
	pin, err := randomPin()
	if err != nil {
		return nil, nil, err
	}
	s.reopened[fmt.Sprint(session.json["sessionId"])] = reopenedSession{deviceID: session.deviceID, at: now}
	delete(s.sessions, id)
	delete(s.repeatOrders, id)
	s.pins[id] = pin

	rec := s.orders[id]
	expires := now.Add(45 * time.Minute).Format(time.RFC3339)
	staffTicket := cloneMap(rec.staffJSON["ticket"].(map[string]any))
	staffTicket["expiresAt"], staffTicket["usedAt"], staffTicket["usedByBooth"] = expires, nil, nil
	rec.staffJSON["ticket"] = staffTicket
	posTicket := cloneMap(rec.posJSON["ticket"].(map[string]any))
	posTicket["expiresAt"], posTicket["pin"] = expires, pin
	rec.posJSON["ticket"] = posTicket
	history, _ := rec.staffJSON["history"].([]any)
	rec.staffJSON["history"] = append(history, map[string]any{
		"at": now.Format(time.RFC3339), "action": "ticket_reopened", "note": note, "by": shift.staffName,
	})
	order = cloneMap(rec.staffJSON)
	go s.broadcastPosOrder(rec.deviceID, cloneMap(rec.posJSON))
	go s.broadcastStaffOrder(order)
	return map[string]any{
		"orderId": id, "code": rec.posJSON["code"], "queueNumber": staffTicket["queueNumber"],
		"pin": pin, "expiresAt": expires,
	}, order, nil
}

// sessionState tells a booth that was off whether staff opened the ticket again meanwhile.
func (s *Store) sessionState(deviceID, sessionID string) (map[string]any, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if old, ok := s.reopened[sessionID]; ok && old.deviceID == deviceID {
		return map[string]any{"sessionId": sessionID, "reopenedAt": old.at.Format(time.RFC3339)}, nil
	}
	if !s.isSessionOfLocked(deviceID, sessionID) {
		return nil, ErrSessionNotFound
	}
	return map[string]any{"sessionId": sessionID, "reopenedAt": nil}, nil
}

// isSessionOfLocked says whether this booth started the session.
func (s *Store) isSessionOfLocked(deviceID, sessionID string) bool {
	return s.sessionOfLocked(deviceID, sessionID) != nil
}

func (s *Store) sessionOfLocked(deviceID, sessionID string) *sessionRecord {
	for _, session := range s.sessions {
		if session.deviceID == deviceID && session.json["sessionId"] == sessionID {
			return session
		}
	}
	return nil
}
