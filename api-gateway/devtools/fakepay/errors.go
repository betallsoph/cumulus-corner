package fakepay

import "errors"

var (
	// ErrNoOpenShift is returned when cash collection requires an open shift.
	ErrNoOpenShift = errors.New("no_open_shift")
	// ErrShiftAlreadyOpen is returned when opening a second shift.
	ErrShiftAlreadyOpen = errors.New("shift_already_open")
	// ErrUnknownBooth is returned when the device is not mapped to a booth number.
	ErrUnknownBooth = errors.New("unknown_booth")
)
