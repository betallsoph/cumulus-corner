package ipp

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"sync/atomic"
)

const userName = "cumulus"

// Printer states (RFC 8011, 5.4.11).
const (
	PrinterIdle       = 3
	PrinterProcessing = 4
	PrinterStopped    = 5
)

// Job states (RFC 8011, 5.3.7).
const (
	JobPending    = 3
	JobHeld       = 4
	JobProcessing = 5
	JobStopped    = 6
	JobCanceled   = 7
	JobAborted    = 8
	JobCompleted  = 9
)

// StatusError is an answer from the queue that says no.
type StatusError struct {
	Code    uint16
	Message string
}

func (e *StatusError) Error() string {
	return fmt.Sprintf("the print queue answered 0x%04x %s", e.Code, e.Message)
}

// IsStatus reports whether err is an answer with this status code.
func IsStatus(err error, code uint16) bool {
	var status *StatusError
	return errors.As(err, &status) && status.Code == code
}

// Client talks to one print queue.
type Client struct {
	printerURI string
	httpURL    string
	http       *http.Client
	requestID  atomic.Uint32
}

// NewClient takes an address like ipp://localhost:631/printers/L8050. With a socket path the
// connection goes through that Unix socket and the host of the address is only a name.
func NewClient(address, socket string) (*Client, error) {
	u, err := url.Parse(address)
	if err != nil {
		return nil, err
	}
	scheme := map[string]string{"ipp": "http", "ipps": "https"}[u.Scheme]
	if scheme == "" || u.Host == "" {
		return nil, fmt.Errorf("the printer address %q must look like ipp://host:631/printers/name", address)
	}
	target := *u
	target.Scheme = scheme
	if u.Port() == "" {
		target.Host = net.JoinHostPort(u.Hostname(), "631")
	}
	// No kept connections: one that died while idle would look like a job that may have been sent.
	transport := &http.Transport{DisableKeepAlives: true}
	if socket != "" {
		transport.DialContext = func(ctx context.Context, _, _ string) (net.Conn, error) {
			return new(net.Dialer).DialContext(ctx, "unix", socket)
		}
	}
	return &Client{printerURI: address, httpURL: target.String(), http: &http.Client{Transport: transport}}, nil
}

// PrinterInfo is what the queue says about its printer.
type PrinterInfo struct {
	State     int
	Reasons   []string
	Message   string
	Accepting bool
	Markers   []Marker
}

// Marker is one ink. Level is a percentage, or below zero when the printer does not know.
type Marker struct {
	Name, Type string
	Level      int
}

// JobInfo is what the queue says about one job.
type JobInfo struct {
	ID      int
	Name    string
	State   int
	Reasons []string
	Message string
	// Documents is -1 when the queue does not say.
	Documents int
	// Started is when the queue last began to work on the job, 0 when it has not. The unit is up to
	// the queue; a new value means it began again from the start.
	Started int
}

func (c *Client) request(op uint16) (*Message, *Group) {
	m := &Message{Code: op, RequestID: c.requestID.Add(1)}
	g := m.AddGroup(TagOperation)
	// The order of the first three is fixed by RFC 8011, 4.1.4.
	g.Add("attributes-charset", TagCharset, "utf-8")
	g.Add("attributes-natural-language", TagLanguage, "en")
	g.Add("printer-uri", TagURI, c.printerURI)
	return m, g
}

func addUser(g *Group) { g.Add("requesting-user-name", TagName, userName) }

func (c *Client) do(ctx context.Context, m *Message, document io.Reader, size int64) (*Message, error) {
	head, err := m.Encode()
	if err != nil {
		return nil, err
	}
	var body io.Reader = bytes.NewReader(head)
	length := int64(len(head))
	if document != nil {
		body = io.MultiReader(body, document)
		length += size
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.httpURL, body)
	if err != nil {
		return nil, err
	}
	req.ContentLength = length
	req.Header.Set("Content-Type", "application/ipp")
	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("the print queue answered HTTP %s", res.Status)
	}
	answer, err := Decode(res.Body)
	if err != nil {
		return nil, err
	}
	if answer.Code >= 0x0100 {
		return nil, &StatusError{answer.Code, answer.Group(TagOperation).Get("status-message").Str()}
	}
	return answer, nil
}

// Printer asks for the state of the printer.
func (c *Client) Printer(ctx context.Context) (PrinterInfo, error) {
	m, g := c.request(OpGetPrinterAttr)
	addUser(g)
	g.Add("requested-attributes", TagKeyword, "printer-state", "printer-state-reasons", "printer-state-message",
		"printer-is-accepting-jobs", "marker-names", "marker-types", "marker-levels")
	answer, err := c.do(ctx, m, nil, 0)
	if err != nil {
		return PrinterInfo{}, err
	}
	p := answer.Group(TagPrinter)
	state, ok := p.Get("printer-state").Int()
	if !ok {
		return PrinterInfo{}, errors.New("the print queue did not say its state")
	}
	accepting, told := p.Get("printer-is-accepting-jobs").Bool()
	info := PrinterInfo{
		State:     state,
		Reasons:   p.Get("printer-state-reasons").Strings(),
		Message:   p.Get("printer-state-message").Str(),
		Accepting: accepting || !told,
	}
	types, levels := p.Get("marker-types").Strings(), p.Get("marker-levels").Ints()
	for i, name := range p.Get("marker-names").Strings() {
		marker := Marker{Name: name, Level: -1}
		if i < len(types) {
			marker.Type = types[i]
		}
		if i < len(levels) {
			marker.Level = levels[i]
		}
		info.Markers = append(info.Markers, marker)
	}
	return info, nil
}

// CreateJob opens a job without a document. Nothing prints until SendDocument.
func (c *Client) CreateJob(ctx context.Context, name string, options []Attr) (int, error) {
	m, g := c.request(OpCreateJob)
	addUser(g)
	g.Add("job-name", TagName, name)
	if len(options) > 0 {
		m.AddGroup(TagJob).Attrs = options
	}
	answer, err := c.do(ctx, m, nil, 0)
	if err != nil {
		return 0, err
	}
	id, ok := answer.Group(TagJob).Get("job-id").Int()
	if !ok || id <= 0 {
		return 0, errors.New("the print queue gave no job id")
	}
	return id, nil
}

// SendDocument gives the job its only document, and the job starts.
func (c *Client) SendDocument(ctx context.Context, id int, format string, document io.Reader, size int64) error {
	m, g := c.request(OpSendDocument)
	g.Add("job-id", TagInteger, id)
	addUser(g)
	g.Add("document-format", TagMimeType, format)
	g.Add("last-document", TagBoolean, true)
	_, err := c.do(ctx, m, document, size)
	return err
}

func jobAttributes(g *Group) {
	g.Add("requested-attributes", TagKeyword, "job-id", "job-name", "job-state", "job-state-reasons",
		"job-printer-state-message", "number-of-documents", "time-at-processing")
}

func readJob(g *Group) JobInfo {
	info := JobInfo{Name: g.Get("job-name").Str(), Reasons: g.Get("job-state-reasons").Strings(),
		Message: g.Get("job-printer-state-message").Str()}
	info.ID, _ = g.Get("job-id").Int()
	info.State, _ = g.Get("job-state").Int()
	info.Started, _ = g.Get("time-at-processing").Int()
	var told bool
	if info.Documents, told = g.Get("number-of-documents").Int(); !told {
		// Without this answer nobody can say that the queue has no picture.
		info.Documents = -1
	}
	return info
}

// Job asks for one job. A job the queue does not know gives StatusNotFound.
func (c *Client) Job(ctx context.Context, id int) (JobInfo, error) {
	m, g := c.request(OpGetJobAttrs)
	g.Add("job-id", TagInteger, id)
	addUser(g)
	jobAttributes(g)
	answer, err := c.do(ctx, m, nil, 0)
	if err != nil {
		return JobInfo{}, err
	}
	job := readJob(answer.Group(TagJob))
	if job.State == 0 {
		return JobInfo{}, errors.New("the print queue did not say the state of the job")
	}
	return job, nil
}

// FindJob looks through every job the queue remembers, finished ones too, for this name.
func (c *Client) FindJob(ctx context.Context, name string) (JobInfo, bool, error) {
	m, g := c.request(OpGetJobs)
	addUser(g)
	g.Add("which-jobs", TagKeyword, "all")
	g.Add("my-jobs", TagBoolean, false)
	jobAttributes(g)
	answer, err := c.do(ctx, m, nil, 0)
	if err != nil {
		return JobInfo{}, false, err
	}
	for _, group := range answer.Groups {
		if group.Tag == TagJob && group.Get("job-name").Str() == name {
			return readJob(group), true, nil
		}
	}
	return JobInfo{}, false, nil
}

// CancelJob stops a job.
func (c *Client) CancelJob(ctx context.Context, id int) error {
	m, g := c.request(OpCancelJob)
	g.Add("job-id", TagInteger, id)
	addUser(g)
	_, err := c.do(ctx, m, nil, 0)
	return err
}
