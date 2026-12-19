package main

import (
	"flag"
	"fmt"
	"os"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"github.com/betallsoph/cumulus-corner/api-gateway/internal/devices"
)

const defaultConfigPath = "config.json"

func keysCommand(args []string) {
	if len(args) == 0 {
		printKeysUsage()
		os.Exit(2)
	}
	switch args[0] {
	case "add":
		keysAdd(args[1:])
	case "list":
		keysList(args[1:])
	case "revoke":
		keysRevoke(args[1:])
	default:
		printKeysUsage()
		os.Exit(2)
	}
}

func printKeysUsage() {
	fmt.Fprintf(os.Stderr, "Usage:\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys add --kind <kind> --name <name> [--shop <code>] [--config <file>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys list [--config <file>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys revoke <id> [--config <file>]\n")
}

func keysAdd(args []string) {
	fs := flag.NewFlagSet("keys add", flag.ExitOnError)
	configPath := fs.String("config", defaultConfigPath, "path to config JSON file")
	kind := fs.String("kind", "", "device kind")
	name := fs.String("name", "", "device display name")
	shop := fs.String("shop", "", "shop code (defaults to config shopId)")
	_ = fs.Parse(args)
	if *kind == "" || *name == "" {
		printKeysUsage()
		os.Exit(2)
	}
	cfg, err := config.Load(*configPath)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	shopID := cfg.ShopID
	if strings.TrimSpace(*shop) != "" {
		shopID = *shop
	}
	d, key, err := devices.AddDevice(cfg.DeviceFile, shopID, *kind, *name)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	base, ok := devices.AllowedKinds[d.Kind]
	if !ok || base == "" {
		fmt.Fprintf(os.Stdout, "device %s created (kind %s)\n", d.ID, d.Kind)
		fmt.Fprintln(os.Stdout, "key (shown once):", key)
		return
	}
	link := fmt.Sprintf("http://%s%s?key=%s", cfg.PublicHostPort(), base, key)
	fmt.Fprintf(os.Stdout, "device %s created\n", d.ID)
	fmt.Fprintln(os.Stdout, "key (shown once):", key)
	fmt.Fprintln(os.Stdout, "link:", link)
}

func keysList(args []string) {
	fs := flag.NewFlagSet("keys list", flag.ExitOnError)
	configPath := fs.String("config", defaultConfigPath, "path to config JSON file")
	_ = fs.Parse(args)
	if fs.NArg() != 0 {
		printKeysUsage()
		os.Exit(2)
	}
	cfg, err := config.Load(*configPath)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	store, err := devices.Open(cfg.DeviceFile, cfg.DeviceReloadIntervalSec)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	defer store.Close()
	w := tabwriter.NewWriter(os.Stdout, 0, 0, 2, ' ', 0)
	fmt.Fprintln(w, "ID\tKIND\tNAME\tSHOP\tCREATED\tREVOKED")
	for _, d := range store.List() {
		revoked := ""
		if d.RevokedAt != nil {
			revoked = d.RevokedAt.UTC().Format(time.RFC3339)
		}
		fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%s\t%s\n", d.ID, d.Kind, d.Name, d.ShopID, d.CreatedAt.UTC().Format(time.RFC3339), revoked)
	}
	_ = w.Flush()
}

func keysRevoke(args []string) {
	fs := flag.NewFlagSet("keys revoke", flag.ExitOnError)
	configPath := fs.String("config", defaultConfigPath, "path to config JSON file")
	_ = fs.Parse(args)
	if fs.NArg() != 1 {
		printKeysUsage()
		os.Exit(2)
	}
	cfg, err := config.Load(*configPath)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if err := devices.RevokeDevice(cfg.DeviceFile, fs.Arg(0)); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
