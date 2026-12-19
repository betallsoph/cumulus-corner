package devices

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// ErrUnknown is returned when the key does not match any device.
var ErrUnknown = errors.New("unknown device key")

// ErrRevoked is returned when the device key was revoked.
var ErrRevoked = errors.New("revoked device key")

// Device is one entry in the device file.
type Device struct {
	ID        string     `json:"id"`
	ShopID    string     `json:"shopId"`
	Kind      string     `json:"kind"`
	Name      string     `json:"name"`
	KeyHash   string     `json:"keyHash"`
	CreatedAt time.Time  `json:"createdAt"`
	RevokedAt *time.Time `json:"revokedAt"`
}

type fileData struct {
	Devices []Device `json:"devices"`
}

// LookupResult is returned when resolving a device key.
type LookupResult struct {
	Device Device
}

// Store keeps devices in memory and reloads the file when it changes.
type Store struct {
	path     string
	interval time.Duration

	mu      sync.RWMutex
	devices []Device

	stop chan struct{}
	wg   sync.WaitGroup
}

// Open loads the device file and starts polling for changes.
func Open(path string, reloadIntervalSec int) (*Store, error) {
	s := &Store{
		path:     path,
		interval: time.Duration(reloadIntervalSec) * time.Second,
		stop:     make(chan struct{}),
	}
	if err := s.reload(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	s.wg.Add(1)
	go s.poll()
	return s, nil
}

func (s *Store) Close() {
	close(s.stop)
	s.wg.Wait()
}

func (s *Store) poll() {
	defer s.wg.Done()
	var lastMod time.Time
	ticker := time.NewTicker(s.interval)
	defer ticker.Stop()
	for {
		select {
		case <-s.stop:
			return
		case <-ticker.C:
			info, err := os.Stat(s.path)
			if err != nil {
				continue
			}
			if !lastMod.IsZero() && !info.ModTime().After(lastMod) {
				continue
			}
			lastMod = info.ModTime()
			if err := s.reload(); err != nil {
				log.Printf("devices: reload failed: %v", err)
			}
		}
	}
}

// ReloadNow forces a reload from disk (used after key commands in-process).
func (s *Store) ReloadNow() error {
	return s.reload()
}

func (s *Store) reload() error {
	data, err := os.ReadFile(s.path)
	if err != nil {
		return err
	}
	var parsed fileData
	if err := json.Unmarshal(data, &parsed); err != nil {
		return err
	}
	s.mu.Lock()
	s.devices = parsed.Devices
	s.mu.Unlock()
	return nil
}

// LookupByKey finds a device by plaintext key using constant-time hash compare.
func (s *Store) LookupByKey(key string) (Device, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var match *Device
	for i := range s.devices {
		if !KeyMatchesHash(key, s.devices[i].KeyHash) {
			continue
		}
		if match != nil {
			return Device{}, ErrUnknown
		}
		d := s.devices[i]
		match = &d
	}
	if match == nil {
		return Device{}, ErrUnknown
	}
	if match.RevokedAt != nil {
		return Device{}, ErrRevoked
	}
	return *match, nil
}

// List returns devices without key material.
func (s *Store) List() []Device {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Device, len(s.devices))
	copy(out, s.devices)
	return out
}

// HashKey returns the stored hash for a plaintext key.
func HashKey(key string) string {
	sum := sha256.Sum256([]byte(key))
	return base64.StdEncoding.EncodeToString(sum[:])
}

// KeyMatchesHash compares a key to a stored hash in constant time.
func KeyMatchesHash(key, stored string) bool {
	return subtle.ConstantTimeCompare([]byte(HashKey(key)), []byte(stored)) == 1
}

func newID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

// GenerateKey creates a new device key string.
func GenerateKey() (string, error) {
	var raw [32]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", err
	}
	return "ccd_" + base64.RawURLEncoding.EncodeToString(raw[:]), nil
}

// AllowedKinds for key creation.
var AllowedKinds = map[string]string{
	"pos-ipad": "/pos/",
	"staff-pc": "/staff/",
	"booth":    "",
}

// AddDevice appends a device with a new key; returns plaintext key once.
func AddDevice(path, shopID, kind, name string) (device Device, plaintext string, err error) {
	if _, ok := AllowedKinds[kind]; !ok {
		return Device{}, "", fmt.Errorf("unknown kind %q", kind)
	}
	plaintext, err = GenerateKey()
	if err != nil {
		return Device{}, "", err
	}
	device = Device{
		ID:        newID(),
		ShopID:    shopID,
		Kind:      kind,
		Name:      name,
		KeyHash:   HashKey(plaintext),
		CreatedAt: time.Now().UTC(),
	}
	if err := withFileUpdate(path, func(data *fileData) error {
		data.Devices = append(data.Devices, device)
		return nil
	}); err != nil {
		return Device{}, "", err
	}
	return device, plaintext, nil
}

// RevokeDevice marks a device revoked by id.
func RevokeDevice(path, id string) error {
	now := time.Now().UTC()
	return withFileUpdate(path, func(data *fileData) error {
		for i := range data.Devices {
			if data.Devices[i].ID != id {
				continue
			}
			if data.Devices[i].RevokedAt != nil {
				return nil
			}
			data.Devices[i].RevokedAt = &now
			return nil
		}
		return fmt.Errorf("device %q not found", id)
	})
}

func withFileUpdate(path string, fn func(*fileData) error) error {
	var data fileData
	if b, err := os.ReadFile(path); err == nil {
		if err := json.Unmarshal(b, &data); err != nil {
			return err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err := fn(&data); err != nil {
		return err
	}
	out, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return err
	}
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dir, "devices-*.json")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	if _, err := tmp.Write(out); err != nil {
		tmp.Close()
		os.Remove(tmpPath)
		return err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpPath)
		return err
	}
	if err := os.Chmod(tmpPath, 0o600); err != nil {
		os.Remove(tmpPath)
		return err
	}
	return os.Rename(tmpPath, path)
}
