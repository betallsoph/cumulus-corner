package queue

import (
	"encoding/json"
	"sync"
)

// Event is one message of the live channel.
type Event struct {
	Name string
	Data json.RawMessage
}

// live sends events to every open board.
type live struct {
	mu     sync.Mutex
	boards map[chan Event]struct{}
}

// A board that stops reading is cut off instead of filling the memory; it connects again by itself.
const waitingEvents = 256

func (l *live) subscribe(first []Event) (events <-chan Event, stop func()) {
	ch := make(chan Event, waitingEvents+len(first))
	for _, e := range first {
		ch <- e
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.boards == nil {
		l.boards = map[chan Event]struct{}{}
	}
	l.boards[ch] = struct{}{}
	return ch, func() {
		l.mu.Lock()
		defer l.mu.Unlock()
		l.dropLocked(ch)
	}
}

func (l *live) dropLocked(ch chan Event) {
	if _, ok := l.boards[ch]; ok {
		delete(l.boards, ch)
		close(ch)
	}
}

func newEvent(name string, data any) Event {
	raw, err := json.Marshal(data)
	if err != nil {
		panic(err)
	}
	return Event{name, raw}
}

func (l *live) send(e Event) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for ch := range l.boards {
		select {
		case ch <- e:
		default:
			l.dropLocked(ch)
		}
	}
}

func (l *live) closeAll() {
	l.mu.Lock()
	defer l.mu.Unlock()
	for ch := range l.boards {
		l.dropLocked(ch)
	}
}
