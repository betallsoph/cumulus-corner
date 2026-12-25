// Package ipp talks to a printer queue with the Internet Printing Protocol (RFC 8010 and 8011).
package ipp

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
)

// Tag is a delimiter or a value type on the wire.
type Tag byte

const (
	// TagByValue is for Collection, Range and Resolution values, which can have only one tag.
	TagByValue Tag = 0

	TagOperation   Tag = 0x01
	TagJob         Tag = 0x02
	TagEnd         Tag = 0x03
	TagPrinter     Tag = 0x04
	TagUnsupported Tag = 0x05

	TagUnknown  Tag = 0x12
	TagNoValue  Tag = 0x13
	TagInteger  Tag = 0x21
	TagBoolean  Tag = 0x22
	TagEnum     Tag = 0x23
	TagText     Tag = 0x41
	TagName     Tag = 0x42
	TagKeyword  Tag = 0x44
	TagURI      Tag = 0x45
	TagCharset  Tag = 0x47
	TagLanguage Tag = 0x48
	TagMimeType Tag = 0x49

	tagResolution     Tag = 0x32
	tagRange          Tag = 0x33
	tagCollection     Tag = 0x34
	tagTextWithLang   Tag = 0x35
	tagNameWithLang   Tag = 0x36
	tagEndCollect     Tag = 0x37
	tagMemberAttrName Tag = 0x4a
)

// Operations used here.
const (
	OpValidateJob    uint16 = 0x0004
	OpCreateJob      uint16 = 0x0005
	OpSendDocument   uint16 = 0x0006
	OpCancelJob      uint16 = 0x0008
	OpGetJobAttrs    uint16 = 0x0009
	OpGetJobs        uint16 = 0x000a
	OpGetPrinterAttr uint16 = 0x000b
)

// Status codes used here. Everything below 0x0100 is a success.
const (
	StatusOK              uint16 = 0x0000
	StatusBadRequest      uint16 = 0x0400
	StatusNotPossible     uint16 = 0x0404
	StatusNotFound        uint16 = 0x0406
	StatusFormatUnknown   uint16 = 0x040a
	StatusOpNotSupported  uint16 = 0x0501
	StatusNotAcceptingJob uint16 = 0x0506
)

// Collection is a value made of named attributes, for example media-col.
type Collection []Attr

// Range is a rangeOfInteger value.
type Range struct{ Low, High int }

// Resolution is a resolution value; Unit 3 means dots per inch.
type Resolution struct {
	X, Y int
	Unit byte
}

// Attr is one attribute. Values hold int, bool, string, Collection, Range, Resolution, or nil for
// "no value" and "unknown". Types this program never reads stay []byte.
type Attr struct {
	Name   string
	Tag    Tag
	Values []any
}

// Group is a list of attributes behind one delimiter tag.
type Group struct {
	Tag   Tag
	Attrs []Attr
}

// Get returns the attribute with this name, or nil.
func (g *Group) Get(name string) *Attr {
	if g == nil {
		return nil
	}
	for i := range g.Attrs {
		if g.Attrs[i].Name == name {
			return &g.Attrs[i]
		}
	}
	return nil
}

// Add appends one attribute.
func (g *Group) Add(name string, tag Tag, values ...any) {
	g.Attrs = append(g.Attrs, Attr{Name: name, Tag: tag, Values: values})
}

// Strings returns every text value.
func (a *Attr) Strings() []string {
	if a == nil {
		return nil
	}
	var out []string
	for _, v := range a.Values {
		if s, ok := v.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

// Ints returns every number value.
func (a *Attr) Ints() []int {
	if a == nil {
		return nil
	}
	var out []int
	for _, v := range a.Values {
		if n, ok := v.(int); ok {
			out = append(out, n)
		}
	}
	return out
}

// Str returns the first text value, or "".
func (a *Attr) Str() string {
	if s := a.Strings(); len(s) > 0 {
		return s[0]
	}
	return ""
}

// Int returns the first number value.
func (a *Attr) Int() (int, bool) {
	if n := a.Ints(); len(n) > 0 {
		return n[0], true
	}
	return 0, false
}

// Bool returns the first true or false value.
func (a *Attr) Bool() (value, ok bool) {
	if a == nil || len(a.Values) == 0 {
		return false, false
	}
	value, ok = a.Values[0].(bool)
	return value, ok
}

// Message is a request or an answer. Code is the operation or the status.
type Message struct {
	Code      uint16
	RequestID uint32
	Groups    []*Group
}

// Group returns the first group with this tag, or nil.
func (m *Message) Group(tag Tag) *Group {
	for _, g := range m.Groups {
		if g.Tag == tag {
			return g
		}
	}
	return nil
}

// AddGroup appends an empty group.
func (m *Message) AddGroup(tag Tag) *Group {
	g := &Group{Tag: tag}
	m.Groups = append(m.Groups, g)
	return g
}

// Encode returns the bytes of the message, without any document data.
func (m *Message) Encode() ([]byte, error) {
	b := []byte{2, 0}
	b = binary.BigEndian.AppendUint16(b, m.Code)
	b = binary.BigEndian.AppendUint32(b, m.RequestID)
	var err error
	for _, g := range m.Groups {
		b = append(b, byte(g.Tag))
		for _, a := range g.Attrs {
			if b, err = appendAttr(b, a); err != nil {
				return nil, err
			}
		}
	}
	return append(b, byte(TagEnd)), nil
}

func appendString(b []byte, s string) ([]byte, error) {
	if len(s) > 0x7fff {
		return nil, fmt.Errorf("ipp: a value of %d bytes is too long", len(s))
	}
	b = binary.BigEndian.AppendUint16(b, uint16(len(s)))
	return append(b, s...), nil
}

func appendAttr(b []byte, a Attr) ([]byte, error) {
	if len(a.Values) == 0 {
		return nil, fmt.Errorf("ipp: attribute %s has no value", a.Name)
	}
	var err error
	name := a.Name
	for _, v := range a.Values {
		tag := a.Tag
		switch v.(type) {
		case Collection:
			tag = tagCollection
		case Range:
			tag = tagRange
		case Resolution:
			tag = tagResolution
		}
		if b, err = appendString(append(b, byte(tag)), name); err != nil {
			return nil, err
		}
		if b, err = appendValue(b, a.Name, v); err != nil {
			return nil, err
		}
		// More values of the same attribute have an empty name.
		name = ""
	}
	return b, nil
}

func appendMembers(b []byte, c Collection) ([]byte, error) {
	var err error
	for _, member := range c {
		b = append(b, byte(tagMemberAttrName), 0, 0)
		if b, err = appendString(b, member.Name); err != nil {
			return nil, err
		}
		member.Name = ""
		if b, err = appendAttr(b, member); err != nil {
			return nil, err
		}
	}
	return append(b, byte(tagEndCollect), 0, 0, 0, 0), nil
}

func appendValue(b []byte, name string, v any) ([]byte, error) {
	switch v := v.(type) {
	case nil:
		return append(b, 0, 0), nil
	case int:
		if int(int32(v)) != v {
			return nil, fmt.Errorf("ipp: %s: %d does not fit", name, v)
		}
		return binary.BigEndian.AppendUint32(append(b, 0, 4), uint32(int32(v))), nil
	case bool:
		if v {
			return append(b, 0, 1, 1), nil
		}
		return append(b, 0, 1, 0), nil
	case string:
		return appendString(b, v)
	case Range:
		b = binary.BigEndian.AppendUint32(append(b, 0, 8), uint32(int32(v.Low)))
		return binary.BigEndian.AppendUint32(b, uint32(int32(v.High))), nil
	case Collection:
		return appendMembers(append(b, 0, 0), v)
	case Resolution:
		b = binary.BigEndian.AppendUint32(append(b, 0, 9), uint32(int32(v.X)))
		b = binary.BigEndian.AppendUint32(b, uint32(int32(v.Y)))
		return append(b, v.Unit), nil
	}
	return nil, fmt.Errorf("ipp: %s: cannot send a %T", name, v)
}

// maxAttrs stops a broken answer from filling the memory.
const maxAttrs = 100_000

type decoder struct {
	r     io.Reader
	count int
}

// Decode reads one message and leaves r at the first byte of the document data.
func Decode(r io.Reader) (*Message, error) {
	d := &decoder{r: r}
	head, err := d.bytes(8)
	if err != nil {
		return nil, err
	}
	m := &Message{Code: binary.BigEndian.Uint16(head[2:]), RequestID: binary.BigEndian.Uint32(head[4:])}
	var group *Group
	for {
		tag, err := d.tag()
		if err != nil {
			return nil, err
		}
		if tag == TagEnd {
			return m, nil
		}
		if tag < 0x10 {
			group = m.AddGroup(tag)
			continue
		}
		if group == nil {
			return nil, errors.New("ipp: a value before the first group")
		}
		name, err := d.string()
		if err != nil {
			return nil, err
		}
		value, err := d.value(tag)
		if err != nil {
			return nil, err
		}
		if name != "" {
			group.Attrs = append(group.Attrs, Attr{Name: name, Tag: tag, Values: []any{value}})
			continue
		}
		if len(group.Attrs) == 0 {
			return nil, errors.New("ipp: a value without a name")
		}
		last := &group.Attrs[len(group.Attrs)-1]
		last.Values = append(last.Values, value)
	}
}

func (d *decoder) bytes(n int) ([]byte, error) {
	b := make([]byte, n)
	if _, err := io.ReadFull(d.r, b); err != nil {
		return nil, fmt.Errorf("ipp: message cut short: %w", err)
	}
	return b, nil
}

func (d *decoder) tag() (Tag, error) {
	if d.count++; d.count > maxAttrs {
		return 0, errors.New("ipp: too many attributes")
	}
	b, err := d.bytes(1)
	if err != nil {
		return 0, err
	}
	return Tag(b[0]), nil
}

func (d *decoder) string() (string, error) {
	size, err := d.bytes(2)
	if err != nil {
		return "", err
	}
	b, err := d.bytes(int(binary.BigEndian.Uint16(size)))
	return string(b), err
}

func (d *decoder) value(tag Tag) (any, error) {
	raw, err := d.string()
	if err != nil {
		return nil, err
	}
	number := func(at int) int { return int(int32(binary.BigEndian.Uint32([]byte(raw[at:])))) }
	wrong := func() (any, error) { return nil, fmt.Errorf("ipp: a value of type 0x%02x has a wrong size", byte(tag)) }
	switch {
	case tag == tagCollection:
		return d.collection(0)
	case tag >= 0x10 && tag < 0x20:
		return nil, nil
	case tag == TagInteger || tag == TagEnum:
		if len(raw) != 4 {
			return wrong()
		}
		return number(0), nil
	case tag == TagBoolean:
		if len(raw) != 1 {
			return wrong()
		}
		return raw[0] != 0, nil
	case tag == tagRange:
		if len(raw) != 8 {
			return wrong()
		}
		return Range{number(0), number(4)}, nil
	case tag == tagResolution:
		if len(raw) != 9 {
			return wrong()
		}
		return Resolution{number(0), number(4), raw[8]}, nil
	case tag == tagTextWithLang || tag == tagNameWithLang:
		// Two strings with their sizes: language, then text.
		if len(raw) < 4 {
			return wrong()
		}
		lang := int(binary.BigEndian.Uint16([]byte(raw)))
		if len(raw) < 4+lang {
			return wrong()
		}
		return raw[4+lang:], nil
	case tag >= 0x40 && tag < 0x60:
		return raw, nil
	}
	return []byte(raw), nil
}

func (d *decoder) collection(depth int) (Collection, error) {
	if depth > 8 {
		return nil, errors.New("ipp: collection too deep")
	}
	c := Collection{}
	for {
		tag, err := d.tag()
		if err != nil {
			return nil, err
		}
		if _, err := d.string(); err != nil {
			return nil, err
		}
		if tag == tagEndCollect {
			_, err := d.string()
			return c, err
		}
		if tag == tagMemberAttrName {
			name, err := d.string()
			if err != nil {
				return nil, err
			}
			c = append(c, Attr{Name: name})
			continue
		}
		if len(c) == 0 {
			return nil, errors.New("ipp: a collection value without a name")
		}
		var value any
		if tag == tagCollection {
			if _, err = d.string(); err == nil {
				value, err = d.collection(depth + 1)
			}
		} else {
			value, err = d.value(tag)
		}
		if err != nil {
			return nil, err
		}
		last := &c[len(c)-1]
		last.Tag = tag
		last.Values = append(last.Values, value)
	}
}
