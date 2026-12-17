package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"

	"github.com/betallsoph/cumulus-corner/api-gateway/devtools/fakepay"
)

func main() {
	addr := flag.String("listen", "127.0.0.1:7001", "listen address")
	shop := flag.String("shop", "DL01", "shop code")
	autoPay := flag.Int("auto-pay-seconds", 8, "bank auto pay delay")
	flag.Parse()

	store, err := fakepay.NewStore(*shop, *autoPay)
	if err != nil {
		log.Fatal(err)
	}
	srv := fakepay.NewServer(store)
	log.Printf("fake-payment listening on %s", *addr)
	if err := http.ListenAndServe(*addr, srv.Handler()); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
