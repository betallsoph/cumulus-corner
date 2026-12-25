package fakepay

import (
	"errors"
	"time"
)

// ErrRepeatCodeNotUsable covers wrong, unused, spent and yesterday's codes alike.
var ErrRepeatCodeNotUsable = errors.New("this code brings no discount")

// repeatPrice is the price of another round the same day, in whole thousands, rounded down.
func repeatPrice(price, percentOff int) int { return price * (100 - percentOff) / 100 / 1000 * 1000 }

func (s *Store) repeatPercentOff() (int, error) {
	cat, err := s.Catalog()
	if err != nil {
		return 0, err
	}
	percent, _ := cat["repeatPercentOff"].(float64)
	return int(percent), nil
}

// checkRepeatCodeLocked finds the order whose used ticket has this code and still brings the discount.
func (s *Store) checkRepeatCodeLocked(deviceID, code string) (string, error) {
	now := s.now()
	guard := s.guards[deviceID]
	if guard == nil {
		guard = &boothGuard{}
		s.guards[deviceID] = guard
	}
	if now.Before(guard.lockedUntil) {
		return "", guard.wait(now)
	}
	for id, session := range s.sessions {
		if s.pins[id] != code || s.shopDay(session.usedAt) != s.shopDay(now) {
			continue
		}
		if discount, _ := s.orders[id].staffJSON["discountVnd"].(int); discount > 0 {
			continue
		}
		if holder := s.orders[s.repeatOrders[id]]; holder != nil {
			switch holder.staffJSON["status"] {
			case "awaiting_payment", "awaiting_cash", "expired", "cancelled":
			default:
				continue
			}
		}
		guard.wrong = 0
		return id, nil
	}
	guard.wrong++
	if guard.wrong < redeemMaxTry {
		return "", ErrRepeatCodeNotUsable
	}
	guard.wrong = 0
	guard.lockedUntil = now.Add(redeemLockFor)
	return "", guard.wait(now)
}

// repeatOffer gives the prices of another round, by package id.
func (s *Store) repeatOffer(deviceID, code string) (map[string]any, error) {
	cat, err := s.Catalog()
	if err != nil {
		return nil, err
	}
	percent, err := s.repeatPercentOff()
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	_, err = s.checkRepeatCodeLocked(deviceID, code)
	s.mu.Unlock()
	if err != nil {
		return nil, err
	}
	prices := map[string]any{}
	rows, _ := cat["packages"].([]any)
	for _, row := range rows {
		pkg, _ := row.(map[string]any)
		id, _ := pkg["id"].(string)
		price, _ := pkg["priceVnd"].(float64)
		prices[id] = repeatPrice(int(price), percent)
	}
	return map[string]any{"percentOff": percent, "prices": prices}, nil
}

// holdRepeatDiscountLocked gives the discount to a new order. An earlier order that never took money gives way.
func (s *Store) holdRepeatDiscountLocked(usedOrderID, orderID string) {
	if rec := s.orders[s.repeatOrders[usedOrderID]]; rec != nil && rec.staffJSON["status"] != "cancelled" {
		rec.posJSON["status"] = "cancelled"
		rec.staffJSON["status"] = "cancelled"
		rec.staffJSON["needsAction"] = false
		rec.staffJSON["needsActionReason"] = nil
		rec.staffJSON["bank"] = nil
		history, _ := rec.staffJSON["history"].([]any)
		rec.staffJSON["history"] = append(history, map[string]any{
			"at": s.now().Format(time.RFC3339), "action": "cancelled", "note": "Khách đặt lại đơn giảm giá", "by": nil,
		})
		go s.broadcastPosOrder(rec.deviceID, cloneMap(rec.posJSON))
		go s.broadcastStaffOrder(cloneMap(rec.staffJSON))
	}
	s.repeatOrders[usedOrderID] = orderID
}
