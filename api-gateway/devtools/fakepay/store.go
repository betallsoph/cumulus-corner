package fakepay

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"math/big"
	"os"
	"path/filepath"
	"sync"
	"time"

	_ "time/tzdata"
)

// Store is shared memory for POS and staff APIs.
type Store struct {
	ShopCode       string
	ShopName       string
	AutoPaySeconds int

	mu         sync.Mutex
	codeSeq    int
	queueSeq   int
	shiftSeq   int
	addonSeq   int
	alertSeq   int
	bankOnline bool
	orders     map[string]*orderRecord
	pins       map[string]string
	devices    map[string]*deviceRecord
	posSubs    map[string][]*sseWriter
	staffSubs  []*sseWriter

	nowFnMu sync.RWMutex
	nowFn   func() time.Time

	pendingAutoPay []pendingAutoPay

	settings Settings
	shifts   []*shiftRecord
	alerts   []*alertRecord
	// checklists holds one run per list and day, e.g. "opening 2026-12-26".
	checklists map[string]*checklistRun
	addons     map[string]*addonRecord
	// sessions holds the live session of each order with a used ticket.
	sessions map[string]*sessionRecord
	// reopened holds the sessions that ended because staff opened their ticket again.
	reopened   map[string]reopenedSession
	sessionSeq int
	guards     map[string]*boothGuard
	// repeatOrders maps an order with a used ticket to the order that took its discount last.
	repeatOrders map[string]string
}

type pendingAutoPay struct {
	kind   string
	id     string
	wakeAt time.Time
}

type orderRecord struct {
	posJSON   map[string]any
	staffJSON map[string]any
	deviceID  string
}

type deviceRecord struct {
	id             string
	name           string
	lastBeat       time.Time
	screen         string
	lang           string
	orderID        string
	orderCode      string
	build          string
	resetPending   bool
	lastTickOnline bool
}

// deviceOfflineSec matches staff board mockDeviceOfflineSec.
const deviceOfflineSec = 15

func deviceOnlineAt(d *deviceRecord, at time.Time) bool {
	if d == nil || d.lastBeat.IsZero() {
		return false
	}
	return at.Sub(d.lastBeat) < deviceOfflineSec*time.Second
}

// NewStore loads catalog metadata and defaults. settingsFile is optional.
func NewStore(shopCode string, autoPaySec int, settingsFile string) (*Store, error) {
	if autoPaySec <= 0 {
		autoPaySec = 8
	}
	var st Settings
	if settingsFile != "" {
		st = LoadSettingsFile(settingsFile)
	} else {
		st = loadSettings()
	}
	if st.AddonAutoPaySeconds <= 0 {
		st.AddonAutoPaySeconds = autoPaySec
	}
	s := &Store{
		ShopCode:       shopCode,
		ShopName:       "Cumulus Corner Đà Lạt",
		AutoPaySeconds: autoPaySec,
		codeSeq:        417,
		queueSeq:       21,
		bankOnline:     true,
		orders:         make(map[string]*orderRecord),
		pins:           make(map[string]string),
		devices:        make(map[string]*deviceRecord),
		posSubs:        make(map[string][]*sseWriter),
		settings:       st,
		addons:         make(map[string]*addonRecord),
		sessions:       make(map[string]*sessionRecord),
		reopened:       make(map[string]reopenedSession),
		guards:         make(map[string]*boothGuard),
		repeatOrders:   make(map[string]string),
		checklists:     make(map[string]*checklistRun),
	}
	return s, nil
}

func repoRoot() (string, error) {
	dir, err := os.Getwd()
	if err != nil {
		return "", err
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "shared-contracts", "data", "packages.json")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("repo root not found")
		}
		dir = parent
	}
}

// AddonCatalog reads addons.json from the repo.
func (s *Store) AddonCatalog() (map[string]any, error) {
	root, err := repoRoot()
	if err != nil {
		return nil, err
	}
	b, err := os.ReadFile(filepath.Join(root, "shared-contracts", "data", "addons.json"))
	if err != nil {
		return nil, err
	}
	var cat map[string]any
	if err := json.Unmarshal(b, &cat); err != nil {
		return nil, err
	}
	return cat, nil
}

// Catalog reads packages.json from the repo.
func (s *Store) Catalog() (map[string]any, error) {
	root, err := repoRoot()
	if err != nil {
		return nil, err
	}
	b, err := os.ReadFile(filepath.Join(root, "shared-contracts", "data", "packages.json"))
	if err != nil {
		return nil, err
	}
	var cat map[string]any
	if err := json.Unmarshal(b, &cat); err != nil {
		return nil, err
	}
	return cat, nil
}

func (s *Store) now() time.Time {
	s.nowFnMu.RLock()
	fn := s.nowFn
	s.nowFnMu.RUnlock()
	if fn != nil {
		return fn()
	}
	return time.Now().UTC()
}

// SetNowFunc pins time for tests (fake clock).
func (s *Store) SetNowFunc(fn func() time.Time) {
	s.nowFnMu.Lock()
	s.nowFn = fn
	s.nowFnMu.Unlock()
}

func (s *Store) usingFakeTime() bool {
	s.nowFnMu.RLock()
	defer s.nowFnMu.RUnlock()
	return s.nowFn != nil
}

func randomPin() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(900000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", int(n.Int64())+100000), nil
}

func (s *Store) nextCodeLocked() string {
	c := s.codeSeq
	s.codeSeq++
	return fmt.Sprintf("D%d", c)
}

func (s *Store) nextQueue() string {
	q := fmt.Sprintf("A%03d", s.queueSeq)
	s.queueSeq++
	return q
}
