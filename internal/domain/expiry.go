package domain

import (
	"encoding/json"
	"errors"
	"time"
)

// ErrInvalidOptionalTime is returned when a JSON value for an optional
// timestamp field (expires_at, starts_at) is neither null nor an RFC 3339
// string.
var ErrInvalidOptionalTime = errors.New("optional timestamps must be an RFC 3339 value or null")

// OptionalTime distinguishes three JSON states in an update request: the
// field was omitted (Set false, keep the current value), it was null (Set
// true, Value nil, clear it), or it carried a timestamp (Set true, Value set).
type OptionalTime struct {
	Set   bool
	Value *time.Time
}

// UnmarshalJSON implements json.Unmarshaler for the three-state semantics.
func (o *OptionalTime) UnmarshalJSON(data []byte) error {
	o.Set = true
	if string(data) == "null" {
		o.Value = nil
		return nil
	}
	var s string
	if err := json.Unmarshal(data, &s); err != nil {
		return ErrInvalidOptionalTime
	}
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		return ErrInvalidOptionalTime
	}
	u := t.UTC()
	o.Value = &u
	return nil
}
