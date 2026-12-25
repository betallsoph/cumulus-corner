package ipp

import (
	"bytes"
	"encoding/json"
	"io"
	"reflect"
	"strings"
	"testing"
)

func TestMessageKeepsEveryType(t *testing.T) {
	m := &Message{Code: OpCreateJob, RequestID: 7}
	g := m.AddGroup(TagOperation)
	g.Add("attributes-charset", TagCharset, "utf-8")
	g.Add("last-document", TagBoolean, true)
	g.Add("job-id", TagInteger, -5)
	g.Add("copies-supported", TagByValue, Range{1, 99})
	g.Add("printer-resolution", TagByValue, Resolution{300, 600, 3})
	g.Add("job-name", TagName, "Tờ in của khách")
	g.Add("time-at-completed", TagNoValue, nil)
	g.Add("requested-attributes", TagKeyword, "a", "b", "c")
	size := Collection{{"x-dimension", TagInteger, []any{10160}}, {"y-dimension", TagInteger, []any{15240}}}
	m.AddGroup(TagJob).Add("media-col", TagByValue, Collection{
		{"media-size", tagCollection, []any{size}},
		{"media-type", TagKeyword, []any{"photographic-glossy"}},
	})
	raw, err := m.Encode()
	if err != nil {
		t.Fatal(err)
	}
	r := io.MultiReader(bytes.NewReader(raw), strings.NewReader("PNG"))
	got, err := Decode(r)
	if err != nil {
		t.Fatal(err)
	}
	if got.Code != OpCreateJob || got.RequestID != 7 || len(got.Groups) != 2 {
		t.Fatalf("got %+v", got)
	}
	op := got.Group(TagOperation)
	for i, want := range m.Groups[0].Attrs {
		if !reflect.DeepEqual(op.Attrs[i].Values, want.Values) || op.Attrs[i].Name != want.Name {
			t.Errorf("%s: got %#v, want %#v", want.Name, op.Attrs[i].Values, want.Values)
		}
	}
	if !reflect.DeepEqual(got.Group(TagJob).Get("media-col").Values, m.Groups[1].Attrs[0].Values) {
		t.Errorf("media-col: got %#v", got.Group(TagJob).Get("media-col").Values)
	}
	rest, _ := io.ReadAll(r)
	if string(rest) != "PNG" {
		t.Errorf("the document must follow the message, got %q", rest)
	}
	// Cut anywhere, it is an error and never a panic or half a message.
	for i := range raw {
		if _, err := Decode(bytes.NewReader(raw[:i])); err == nil {
			t.Fatalf("a message cut at byte %d was accepted", i)
		}
	}
}

// The example of RFC 8010, appendix A.1, shortened.
func TestDecodeRFCExample(t *testing.T) {
	raw := "\x01\x01\x00\x02\x00\x00\x00\x01\x01" +
		"\x47\x00\x12attributes-charset\x00\x05utf-8" +
		"\x48\x00\x1battributes-natural-language\x00\x05en-us" +
		"\x45\x00\x0bprinter-uri\x00\x2cipp://printer.example.com/ipp/print/pinetree" +
		"\x42\x00\x08job-name\x00\x06foobar" +
		"\x22\x00\x16ipp-attribute-fidelity\x00\x01\x01" +
		"\x02\x21\x00\x06copies\x00\x04\x00\x00\x00\x14" +
		"\x44\x00\x05sides\x00\x13two-sided-long-edge\x03"
	m, err := Decode(strings.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	copies, _ := m.Group(TagJob).Get("copies").Int()
	fidelity, _ := m.Group(TagOperation).Get("ipp-attribute-fidelity").Bool()
	if copies != 20 || !fidelity || m.Group(TagOperation).Get("job-name").Str() != "foobar" {
		t.Fatalf("got %+v", m)
	}
}

func FuzzDecode(f *testing.F) {
	f.Add([]byte("\x02\x00\x00\x00\x00\x00\x00\x01\x02\x34\x00\x01a\x00\x00\x4a\x00\x00\x00\x01x\x21\x00\x00\x00\x04\x00\x00\x00\x01\x37\x00\x00\x00\x00\x03"))
	f.Fuzz(func(_ *testing.T, raw []byte) { _, _ = Decode(bytes.NewReader(raw)) })
}

func TestOptions(t *testing.T) {
	read := func(text string) ([]Attr, error) {
		var options map[string]any
		if err := json.Unmarshal([]byte(text), &options); err != nil {
			t.Fatal(err)
		}
		return Options(options)
	}
	got, err := read(`{"media": "4x6.Borderless", "print-quality": 5, "EPIJ_Qual": "307", "number-up": 1,
		"print-scaling": "none", "finishings": [3, 4], "media-col": {"media-top-margin": 0}}`)
	if err != nil {
		t.Fatal(err)
	}
	want := []Attr{
		{"EPIJ_Qual", TagKeyword, []any{"307"}},
		{"finishings", TagEnum, []any{3, 4}},
		{"media", TagName, []any{"4x6.Borderless"}},
		{"media-col", TagByValue, []any{Collection{{"media-top-margin", TagInteger, []any{0}}}}},
		{"number-up", TagInteger, []any{1}},
		{"print-quality", TagEnum, []any{5}},
		{"print-scaling", TagKeyword, []any{"none"}},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got  %#v\nwant %#v", got, want)
	}
	for _, bad := range []string{`{"a": 1.5}`, `{"a": null}`, `{"a": []}`, `{"a": [1, "b"]}`, `{"a": {"b": null}}`} {
		if _, err := read(bad); err == nil {
			t.Errorf("%s must be refused", bad)
		}
	}
}

func TestClientAddress(t *testing.T) {
	for address, want := range map[string]string{
		"ipp://localhost/printers/A":      "http://localhost:631/printers/A",
		"ipp://10.0.0.5:8631/ipp/print":   "http://10.0.0.5:8631/ipp/print",
		"ipps://printer.local/ipp/print":  "https://printer.local:631/ipp/print",
		"http://localhost:631/printers/A": "",
		"localhost:631":                   "",
		"ipp:///printers/A":               "",
	} {
		c, err := NewClient(address, "")
		if want == "" {
			if err == nil {
				t.Errorf("%s must be refused", address)
			}
			continue
		}
		if err != nil || c.httpURL != want || c.printerURI != address {
			t.Errorf("%s: got %+v, %v", address, c, err)
		}
	}
}
