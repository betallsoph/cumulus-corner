package limit

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/betallsoph/cumulus-corner/api-gateway/internal/config"
	"golang.org/x/time/rate"
)

// Store applies per-device and per-IP rate limits.
type Store struct {
	cfg config.Limits

	mu        sync.Mutex
	byDevice  map[string]*entry
	byIP      map[string]*entry
	reveal    map[string]*entry
	now       func() time.Time
	idleAfter time.Duration
}

type entry struct {
	lim      *rate.Limiter
	lastUsed time.Time
}

// NewStore builds a limiter store from config.
func NewStore(cfg config.Limits) *Store {
	s := &Store{
		cfg:       cfg,
		byDevice:  make(map[string]*entry),
		byIP:      make(map[string]*entry),
		reveal:    make(map[string]*entry),
		now:       time.Now,
		idleAfter: time.Duration(cfg.IdleLimiterDropMin) * time.Minute,
	}
	go s.reapLoop()
	return s
}

// SetClock replaces the clock used for idle expiry (tests only).
func (s *Store) SetClock(now func() time.Time) {
	s.mu.Lock()
	s.now = now
	s.mu.Unlock()
}

func (s *Store) reapLoop() {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		s.reap()
	}
}

func (s *Store) reap() {
	s.mu.Lock()
	defer s.mu.Unlock()
	cutoff := s.now().Add(-s.idleAfter)
	for _, m := range []map[string]*entry{s.byDevice, s.byIP, s.reveal} {
		for k, e := range m {
			if e.lastUsed.Before(cutoff) {
				delete(m, k)
			}
		}
	}
}

func (s *Store) get(m map[string]*entry, key string, r rate.Limit, burst int) *rate.Limiter {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := m[key]
	if !ok {
		e = &entry{lim: rate.NewLimiter(r, burst)}
		m[key] = e
	}
	e.lastUsed = s.now()
	return e.lim
}

// Allow reports whether the request may proceed and retry-after seconds when denied.
func (s *Store) Allow(r *http.Request, deviceID string, authed bool) (bool, int) {
	if authed {
		lim := s.get(s.byDevice, deviceID, rate.Limit(s.cfg.PerDevicePerSec), s.cfg.PerDeviceBurst)
		if !lim.Allow() {
			return false, retryAfter(lim)
		}
		if r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/reveal-pin") {
			burst := int(s.cfg.RevealPinPerMin)
			if burst < 1 {
				burst = 1
			}
			rev := s.get(s.reveal, deviceID, rate.Limit(s.cfg.RevealPinPerMin/60.0), burst)
			if !rev.Allow() {
				return false, retryAfter(rev)
			}
		}
		return true, 0
	}
	ip := clientIP(r)
	lim := s.get(s.byIP, ip, rate.Limit(s.cfg.PerIPPerSec), s.cfg.PerIPBurst)
	if !lim.Allow() {
		return false, retryAfter(lim)
	}
	return true, 0
}

func retryAfter(lim *rate.Limiter) int {
	res := lim.Reserve()
	if !res.OK() {
		return 1
	}
	delay := res.DelayFrom(time.Now())
	sec := int(delay.Seconds())
	if sec < 1 {
		sec = 1
	}
	res.CancelAt(time.Now())
	return sec
}

func clientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		return strings.TrimSpace(parts[0])
	}
	host, _, _ := strings.Cut(r.RemoteAddr, ":")
	if host == "" {
		return r.RemoteAddr
	}
	return host
}
