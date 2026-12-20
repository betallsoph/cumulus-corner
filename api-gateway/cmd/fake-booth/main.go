package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
)

func main() {
	gateway := flag.String("gateway", "", "shop gateway base URL (or set CUMULUS_GATEWAY_URL)")
	keyFlag := flag.String("key", "", "booth device key (or set CUMULUS_BOOTH_DEVICE_KEY)")
	prints := flag.Int("prints", 0, "number of extra prints to order")
	digital := flag.Bool("digital", false, "include digital files and video upgrade")
	pay := flag.String("pay", "cash", "payment method: cash or qr")
	flag.Parse()

	key := strings.TrimSpace(*keyFlag)
	if key == "" {
		key = envOrEmpty("CUMULUS_BOOTH_DEVICE_KEY")
	}
	if key == "" {
		fmt.Fprintln(os.Stderr, "fake-booth: booth device key required (CUMULUS_BOOTH_DEVICE_KEY or -key)")
		os.Exit(2)
	}
	base := strings.TrimRight(strings.TrimSpace(*gateway), "/")
	if base == "" {
		base = strings.TrimRight(envOrEmpty("CUMULUS_GATEWAY_URL"), "/")
	}
	if base == "" {
		fmt.Fprintln(os.Stderr, "fake-booth: gateway URL required (CUMULUS_GATEWAY_URL or -gateway)")
		os.Exit(2)
	}
	method := strings.ToLower(strings.TrimSpace(*pay))
	if method != "cash" && method != "qr" {
		fmt.Fprintln(os.Stderr, "fake-booth: -pay must be cash or qr")
		os.Exit(2)
	}
	if *prints <= 0 && !*digital {
		fmt.Fprintln(os.Stderr, "fake-booth: specify -prints and/or -digital")
		os.Exit(2)
	}

	var items []map[string]any
	if *prints > 0 {
		items = append(items, map[string]any{"id": "extra_print", "quantity": *prints})
	}
	if *digital {
		items = append(items, map[string]any{"id": "digital_upgrade", "quantity": 1})
	}
	body, err := json.Marshal(map[string]any{
		"items":         items,
		"paymentMethod": method,
	})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	url := base + "/api/payment/booth/addons"
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Device "+key)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusCreated {
		fmt.Fprintf(os.Stderr, "fake-booth: create order failed (%d): %s\n", resp.StatusCode, strings.TrimSpace(string(raw)))
		os.Exit(1)
	}

	var order map[string]any
	if err := json.Unmarshal(raw, &order); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	out, err := json.MarshalIndent(order, "", "  ")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println(string(out))
}

func envOrEmpty(name string) string {
	return strings.TrimSpace(os.Getenv(name))
}
