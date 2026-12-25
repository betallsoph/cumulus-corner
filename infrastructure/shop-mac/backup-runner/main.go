// Command cumulus-backup starts the backup script of the release that runs.
//
// macOS lets only programs with "Full Disk Access" read the booth app's photos from the background, and it gives that
// to a program, not to a script. This small program can have it instead of every script on the Mac. It takes no
// arguments, so nobody can use its right for something else. It must stay the same file: with a new one macOS asks again.
package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"syscall"
)

func main() {
	self, err := os.Executable()
	if err != nil {
		fail(err)
	}
	// <shop>/bin/cumulus-backup starts <shop>/current/shop-mac/shop.
	shop := filepath.Dir(filepath.Dir(self))
	// A child and not a replacement of this process: macOS looks at the program launchd started.
	script := exec.Command(filepath.Join(shop, "current", "shop-mac", "shop"), "minute")
	script.Stdout, script.Stderr = os.Stdout, os.Stderr
	if err := script.Start(); err != nil {
		fail(err)
	}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGTERM, syscall.SIGINT)
	go func() {
		for s := range stop {
			_ = script.Process.Signal(s)
		}
	}()
	err = script.Wait()
	if ended, ok := errors.AsType[*exec.ExitError](err); ok {
		os.Exit(max(ended.ExitCode(), 1))
	}
	if err != nil {
		fail(err)
	}
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "cumulus-backup:", err)
	os.Exit(1)
}
