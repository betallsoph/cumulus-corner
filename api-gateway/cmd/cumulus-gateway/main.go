package main

import (
	"flag"
	"fmt"
	"os"
)

var version = "dev"

func main() {
	if len(os.Args) < 2 {
		printUsage()
		os.Exit(2)
	}
	switch os.Args[1] {
	case "serve":
		serveCmd(os.Args[2:])
	case "keys":
		keysCommand(os.Args[2:])
	case "--version", "-version", "version":
		fmt.Println(version)
	default:
		printUsage()
		os.Exit(2)
	}
}

func printUsage() {
	fmt.Fprintf(os.Stderr, "cumulus-gateway %s\n\n", version)
	fmt.Fprintf(os.Stderr, "Usage:\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway serve -config <file>\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys add --kind <kind> --name <name> [--shop <code>] [--config <file>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys list [--config <file>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys revoke <id> [--config <file>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway --version\n")
}

func serveCmd(args []string) {
	fs := flag.NewFlagSet("serve", flag.ExitOnError)
	configPath := fs.String("config", "", "path to config JSON file")
	_ = fs.Parse(args)
	if *configPath == "" {
		fmt.Fprintln(os.Stderr, "serve: -config is required")
		fs.Usage()
		os.Exit(2)
	}
	if err := runServe(*configPath, version); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
