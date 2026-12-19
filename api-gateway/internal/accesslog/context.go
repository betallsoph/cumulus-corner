package accesslog

import "context"

type ctxKey int

const (
	ctxRequestID ctxKey = iota
	ctxDevice
)

// DeviceFields are logged for authenticated API calls.
type DeviceFields struct {
	ID   string
	Kind string
	Shop string
}

// WithRequestID stores the request id for logging.
func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, ctxRequestID, id)
}

// RequestIDFromContext returns the request id when set.
func RequestIDFromContext(ctx context.Context) string {
	v, _ := ctx.Value(ctxRequestID).(string)
	return v
}

// WithDevice stores device fields for access logs.
func WithDevice(ctx context.Context, d DeviceFields) context.Context {
	return context.WithValue(ctx, ctxDevice, d)
}

// DeviceFromContext returns device fields when set.
func DeviceFromContext(ctx context.Context) (DeviceFields, bool) {
	v, ok := ctx.Value(ctxDevice).(DeviceFields)
	return v, ok
}
