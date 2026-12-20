package main

import (
	"context"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/devtools/fakepay"
)

func main() {
	addr := flag.String("listen", "127.0.0.1:7001", "listen address")
	shop := flag.String("shop", "DL01", "shop code")
	autoPay := flag.Int("auto-pay-seconds", 8, "bank auto pay delay")
	settings := flag.String("settings", "", "optional settings JSON (booth device map, thresholds)")
	flag.Parse()

	store, err := fakepay.NewStore(*shop, *autoPay, *settings)
	if err != nil {
		log.Fatal(err)
	}
	srv := fakepay.NewServer(store)
	defer srv.Close()
	httpSrv := &http.Server{Addr: *addr, Handler: srv.Handler()}

	go func() {
		log.Printf("fake-payment listening on %s", *addr)
		if err := httpSrv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = httpSrv.Shutdown(ctx)
}
