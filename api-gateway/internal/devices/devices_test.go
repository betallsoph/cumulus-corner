package devices

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestAddListRevoke(t *testing.T) {
	path := filepath.Join(t.TempDir(), "devices.json")
	d, key, err := AddDevice(path, "DL01", "pos-ipad", "door")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(key, "ccd_") {
		t.Fatalf("key prefix %q", key)
	}
	store, err := Open(path, 1)
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	got, err := store.LookupByKey(key)
	if err != nil || got.ID != d.ID {
		t.Fatalf("lookup %v %v", got, err)
	}
	list := store.List()
	if len(list) != 1 {
		t.Fatalf("list len %d", len(list))
	}
	for _, row := range list {
		if row.KeyHash != "" && row.KeyHash == key {
			t.Fatal("list must not include key")
		}
	}
	out, _ := os.ReadFile(path)
	if strings.Contains(string(out), key) {
		t.Fatal("key in file")
	}
	if err := RevokeDevice(path, d.ID); err != nil {
		t.Fatal(err)
	}
	time.Sleep(1200 * time.Millisecond)
	if _, err := store.LookupByKey(key); err != ErrRevoked {
		t.Fatalf("want revoked, got %v", err)
	}
}

func TestUnknownKindRefused(t *testing.T) {
	path := filepath.Join(t.TempDir(), "devices.json")
	_, _, err := AddDevice(path, "DL01", "bad-kind", "x")
	if err == nil {
		t.Fatal("expected error")
	}
}

func TestBrokenFileKeepsOldCopy(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "devices.json")
	_, key, err := AddDevice(path, "DL01", "pos-ipad", "door")
	if err != nil {
		t.Fatal(err)
	}
	store, err := Open(path, 1)
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	if err := os.WriteFile(path, []byte("{not json"), 0o600); err != nil {
		t.Fatal(err)
	}
	time.Sleep(1200 * time.Millisecond)
	if _, err := store.LookupByKey(key); err != nil {
		t.Fatalf("should keep old copy: %v", err)
	}
}

func TestListNeverShowsHashes(t *testing.T) {
	path := filepath.Join(t.TempDir(), "devices.json")
	_, _, err := AddDevice(path, "DL01", "staff-pc", "counter")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(path)
	var data fileData
	if err := json.Unmarshal(b, &data); err != nil {
		t.Fatal(err)
	}
	store, _ := Open(path, 60)
	defer store.Close()
	list := store.List()
	if list[0].KeyHash != data.Devices[0].KeyHash {
		t.Fatal("expected hash in struct but not in printed list output")
	}
}
