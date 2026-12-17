package main

import (
	"flag"
	"fmt"
	"os"
)

func keysCommand(args []string) {
	if len(args) == 0 {
		printKeysUsage()
		os.Exit(2)
	}
	switch args[0] {
	case "add", "list", "revoke":
		printKeysUsage()
		fmt.Fprintf(os.Stderr, "\n(subcommand %q not implemented yet)\n", args[0])
		os.Exit(2)
	default:
		printKeysUsage()
		os.Exit(2)
	}
}

func printKeysUsage() {
	fmt.Fprintf(os.Stderr, "Usage:\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys add --config <file> --kind <kind> --name <name> [--shop <code>]\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys list --config <file>\n")
	fmt.Fprintf(os.Stderr, "  cumulus-gateway keys revoke --config <file> <id>\n")
	_ = flag.CommandLine
}
