// Command fake-printer stands in for the real printer: every printed sheet becomes a PNG file.
package main

import (
	"flag"
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/betallsoph/cumulus-corner/services/core-services/print-worker/internal/fakeprinter"
)

func main() {
	listen := flag.String("listen", "127.0.0.1:6310", "address to listen on")
	dir := flag.String("dir", "printed", "folder for the printed sheets")
	paper := flag.Int("paper", 20, "sheets in the tray at the start")
	seconds := flag.Float64("seconds", 12, "time to print one sheet")
	sample := flag.String("sample", "", "write a test picture to this file and stop")
	flag.Parse()
	if err := run(*listen, *dir, *paper, *seconds, *sample); err != nil {
		fmt.Fprintln(os.Stderr, "fake-printer:", err)
		os.Exit(1)
	}
}

func run(listen, dir string, paper int, seconds float64, sample string) error {
	if sample != "" {
		f, err := os.Create(sample)
		if err != nil {
			return err
		}
		defer f.Close()
		return fakeprinter.WriteSample(f)
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	printer := fakeprinter.New(dir, paper, time.Duration(seconds*float64(time.Second)))
	defer printer.Close()
	fmt.Printf("Fake printer at ipp://%s/ipp/print, sheets go to %s\n", listen, dir)
	fmt.Printf("  curl -X POST 'http://%s/fake?fault=jam'    faults: jam cover ink paused offline slow, empty to fix\n", listen)
	fmt.Printf("  curl -X POST 'http://%s/fake?paper=20'     load paper\n", listen)
	fmt.Printf("  curl -X POST 'http://%s/fake?drop=send'    cut the line right after the next picture arrives\n", listen)
	return http.ListenAndServe(listen, printer)
}
