package ipp

import (
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
)

// These attributes look like plain numbers in the settings but are enums on the wire.
var enumOptions = map[string]bool{"print-quality": true, "orientation-requested": true, "finishings": true}

var keyword = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]*$`)

// Options turns the print options of the settings file into attributes. A number becomes an integer
// or enum, text a keyword or name, true or false a boolean, an object a collection and a list
// several values. Names are not checked: a vendor driver has its own.
func Options(options map[string]any) ([]Attr, error) {
	var out []Attr
	for _, name := range slices.Sorted(maps.Keys(options)) {
		list, isList := options[name].([]any)
		if !isList {
			list = []any{options[name]}
		}
		if len(list) == 0 {
			return nil, fmt.Errorf("option %s is an empty list", name)
		}
		attr := Attr{Name: name}
		for _, v := range list {
			tag, value, err := optionValue(name, v)
			if err != nil {
				return nil, err
			}
			if len(attr.Values) > 0 && attr.Tag != tag {
				return nil, fmt.Errorf("option %s mixes different types", name)
			}
			attr.Tag = tag
			attr.Values = append(attr.Values, value)
		}
		out = append(out, attr)
	}
	return out, nil
}

func optionValue(name string, v any) (Tag, any, error) {
	switch v := v.(type) {
	case float64:
		if v != math.Trunc(v) || math.Abs(v) > math.MaxInt32 {
			return 0, nil, fmt.Errorf("option %s must be a whole number", name)
		}
		if enumOptions[name] {
			return TagEnum, int(v), nil
		}
		return TagInteger, int(v), nil
	case bool:
		return TagBoolean, v, nil
	case string:
		if keyword.MatchString(v) {
			return TagKeyword, v, nil
		}
		return TagName, v, nil
	case map[string]any:
		members, err := Options(v)
		if err != nil {
			return 0, nil, fmt.Errorf("option %s: %w", name, err)
		}
		return TagByValue, Collection(members), nil
	}
	return 0, nil, fmt.Errorf("option %s has a value that cannot be sent", name)
}
