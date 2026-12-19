package gateway

import (
	"errors"
	"net/http"
)

type maxBytesWriter struct {
	http.ResponseWriter
	requestID string
}

func (m *maxBytesWriter) Error(err error) {
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		WriteError(m.ResponseWriter, m.requestID, http.StatusRequestEntityTooLarge, "request_too_large", "request body too large")
		return
	}
	http.Error(m.ResponseWriter, http.StatusText(http.StatusInternalServerError), http.StatusInternalServerError)
}
