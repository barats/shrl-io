package domain

import (
	"encoding/json"
	"errors"
	"testing"
	"time"
)

func TestLinkExpired(t *testing.T) {
	now := time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)
	at := now.Add(time.Hour)
	before := now.Add(-time.Hour)

	if (&Link{}).Expired(now) {
		t.Error("a link without expires_at is never expired")
	}
	if (&Link{ExpiresAt: &at}).Expired(now) {
		t.Error("a link expiring in the future is not expired")
	}
	if !(&Link{ExpiresAt: &now}).Expired(now) {
		t.Error("a link is expired at the boundary timestamp")
	}
	if !(&Link{ExpiresAt: &before}).Expired(now) {
		t.Error("a link whose expiry passed is expired")
	}
}

func TestOptionalTimeThreeStates(t *testing.T) {
	// Omitted: Set stays false.
	var omitted OptionalTime
	if err := json.Unmarshal([]byte(`{}`), &struct {
		ExpiresAt *OptionalTime `json:"expires_at"`
	}{ExpiresAt: &omitted}); err == nil {
		// {} does not touch the field
	}
	var zero OptionalTime
	if zero.Set {
		t.Error("zero OptionalTime should be unset")
	}

	// Explicit null: Set true, Value nil.
	var cleared OptionalTime
	if err := json.Unmarshal([]byte(`null`), &cleared); err != nil {
		t.Fatalf("null: %v", err)
	}
	if !cleared.Set || cleared.Value != nil {
		t.Fatalf("null = %+v, want Set true and nil Value", cleared)
	}

	// Timestamp: normalized to UTC.
	var set OptionalTime
	if err := json.Unmarshal([]byte(`"2026-12-18T10:00:00+08:00"`), &set); err != nil {
		t.Fatalf("timestamp: %v", err)
	}
	want := time.Date(2026, 12, 18, 2, 0, 0, 0, time.UTC)
	if !set.Set || set.Value == nil || !set.Value.Equal(want) || set.Value.Location() != time.UTC {
		t.Fatalf("timestamp = %+v, want %v UTC", set, want)
	}

	for _, bad := range []string{`"not-a-time"`, `123`} {
		var v OptionalTime
		if err := json.Unmarshal([]byte(bad), &v); !errors.Is(err, ErrInvalidOptionalTime) {
			t.Errorf("%s: err = %v, want ErrInvalidOptionalTime", bad, err)
		}
	}
}
