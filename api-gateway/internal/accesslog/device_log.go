package accesslog

import "net/http"

// SetDeviceForLog attaches device fields to the access log writer when present in the chain.
func SetDeviceForLog(w http.ResponseWriter, d DeviceFields) {
	for {
		if lw, ok := w.(*writer); ok {
			lw.deviceID = d.ID
			lw.deviceKind = d.Kind
			lw.shopID = d.Shop
			return
		}
		if u, ok := w.(interface{ Unwrap() http.ResponseWriter }); ok {
			w = u.Unwrap()
			continue
		}
		return
	}
}
