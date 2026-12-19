package gateway

import "context"

type ctxKey string

const ctxClientIP ctxKey = "gatewayClientIP"

func withClientIP(ctx context.Context, ip string) context.Context {
	return context.WithValue(ctx, ctxClientIP, ip)
}

func clientIPFromContext(ctx context.Context) string {
	ip, _ := ctx.Value(ctxClientIP).(string)
	return ip
}
