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
	reshoot := flag.Int("reshoot", 0, "order more shots: 1 or 3, needs -session")
	session := flag.String("session", "", "photo session the order belongs to")
	pay := flag.String("pay", "cash", "payment method: cash or qr")
	redeem := flag.String("redeem", "", "6-digit ticket code to trade for a photo session")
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
	if *redeem != "" {
		post(base+"/api/payment/booth/tickets/redeem", key, http.StatusOK, map[string]any{"code": *redeem})
		return
	}
	method := strings.ToLower(strings.TrimSpace(*pay))
	if method != "cash" && method != "qr" {
		fmt.Fprintln(os.Stderr, "fake-booth: -pay must be cash or qr")
		os.Exit(2)
	}
	if *prints <= 0 && !*digital && *reshoot <= 0 {
		fmt.Fprintln(os.Stderr, "fake-booth: specify -prints and/or -digital, -reshoot, or -redeem")
		os.Exit(2)
	}

	var items []map[string]any
	if *prints > 0 {
		items = append(items, map[string]any{"id": "extra_print", "quantity": *prints})
	}
	if *digital {
		items = append(items, map[string]any{"id": "digital_upgrade", "quantity": 1})
	}
	if *reshoot > 0 {
		items = append(items, map[string]any{"id": fmt.Sprintf("reshoot_%d", *reshoot), "quantity": 1})
	}
	order := map[string]any{"items": items, "paymentMethod": method}
	if *session != "" {
		order["sessionId"] = *session
	}
	post(base+"/api/payment/booth/addons", key, http.StatusCreated, order)
}

// post sends one call as the booth and prints the answer, or stops with the error.
func post(url, key string, want int, payload map[string]any) {
	body, err := json.Marshal(payload)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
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
	if resp.StatusCode != want {
		fmt.Fprintf(os.Stderr, "fake-booth: refused (%d): %s\n", resp.StatusCode, strings.TrimSpace(string(raw)))
		if wait := resp.Header.Get("Retry-After"); wait != "" {
			fmt.Fprintf(os.Stderr, "fake-booth: try again in %s seconds\n", wait)
		}
		os.Exit(1)
	}

	var answer map[string]any
	if err := json.Unmarshal(raw, &answer); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	out, err := json.MarshalIndent(answer, "", "  ")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println(string(out))
}

func envOrEmpty(name string) string {
	return strings.TrimSpace(os.Getenv(name))
}
