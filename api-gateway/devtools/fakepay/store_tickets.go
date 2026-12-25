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
		session := map[string]any{
			"sessionId": fmt.Sprintf("session-%d", len(s.sessions)+1),
			"packageId": rec.posJSON["packageId"], "people": rec.posJSON["people"], "lang": rec.posJSON["lang"],
			"queueNumber": ticket["queueNumber"], "startedAt": now.Format(time.RFC3339),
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

// isSessionOfLocked says whether this booth started the session.
func (s *Store) isSessionOfLocked(deviceID, sessionID string) bool {
	for _, session := range s.sessions {
		if session.deviceID == deviceID && session.json["sessionId"] == sessionID {
			return true
		}
	}
	return false
}
