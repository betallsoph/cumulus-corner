package gateway

import (
	"net/http"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/accesslog"
)

func requestIDMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := newRequestID()
		w = &responseWithRequestID{ResponseWriter: w, id: id}
		r = r.WithContext(accesslog.WithRequestID(r.Context(), id))
		next.ServeHTTP(w, r)
	})
}
