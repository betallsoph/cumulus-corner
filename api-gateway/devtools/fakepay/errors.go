package fakepay

import "errors"

var (
	// ErrNoOpenShift is returned when cash collection requires an open shift.
	ErrNoOpenShift = errors.New("no_open_shift")
	// ErrShiftAlreadyOpen is returned when opening a second shift.
	ErrShiftAlreadyOpen = errors.New("shift_already_open")
	// ErrUnknownBooth is returned when the device is not mapped to a booth number.
	ErrUnknownBooth = errors.New("unknown_booth")
	// ErrSessionNotFound is returned when the session was not started by this booth.
	ErrOrderNotFound   = errors.New("no such order")
	ErrSessionNotFound = errors.New("not a session of this booth")
	// ErrTicketNotUsed is returned when there is no ticket used today to open again.
	ErrTicketNotUsed = errors.New("no ticket used today")
	// ErrDiscountTaken is returned when the used ticket already made another one cheaper.
	ErrDiscountTaken = errors.New("this ticket already made another one cheaper")
	// ErrReshootPaid is returned when the session already paid for a reshoot.
	ErrReshootPaid = errors.New("this session already has a paid reshoot")
)
