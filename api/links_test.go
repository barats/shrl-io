package main

import (
	"context"
	"net/http"
	"testing"

	"github.com/barats/shrl-io/internal/store"
)

// The Links list carries each link's all-time visit total: a link with
// recorded visits shows its lifetime count, one with none shows zero.
func TestLinkListIncludesLifetimeVisits(t *testing.T) {
	s := newTestServer(t)
	_, tok := newUser(t, s, "alice", false)

	rec := do(t, s, "POST", "/links", tok, map[string]any{"destination": "https://visited.example.com"})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create visited link = %d, body %s", rec.Code, rec.Body.String())
	}
	var visited struct {
		Code string `json:"code"`
	}
	decode(t, rec, &visited)

	rec = do(t, s, "POST", "/links", tok, map[string]any{"destination": "https://unvisited.example.com"})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create unvisited link = %d, body %s", rec.Code, rec.Body.String())
	}

	if err := s.analytics.ApplyAnalytics(context.Background(), nil,
		[]store.LifetimeIncrement{{Code: visited.Code, Visits: 7}}, nil); err != nil {
		t.Fatalf("seed lifetime: %v", err)
	}

	rec = do(t, s, "GET", "/links", tok, nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("list links = %d (body %s)", rec.Code, rec.Body.String())
	}
	var items []map[string]any
	decode(t, rec, &items)
	if len(items) != 2 {
		t.Fatalf("links = %d items, want 2", len(items))
	}
	byCode := map[string]float64{}
	for _, it := range items {
		code, _ := it["code"].(string)
		v, ok := it["visits"].(float64)
		if !ok {
			t.Fatalf("link %s has no visits field: %v", code, it)
		}
		byCode[code] = v
	}
	if byCode[visited.Code] != 7 {
		t.Fatalf("visited link = %v, want 7", byCode[visited.Code])
	}
	for code, v := range byCode {
		if code != visited.Code && v != 0 {
			t.Fatalf("unvisited link %s = %v, want 0", code, v)
		}
	}
}

func TestLinkExpiryAPI(t *testing.T) {
	s := newTestServer(t)
	_, tok := newUser(t, s, "alice", false)
	expires := "2027-01-02T03:04:05Z"

	rec := do(t, s, "POST", "/links", tok, map[string]any{
		"destination": "https://example.com",
		"expires_at":  expires,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create = %d, body %s", rec.Code, rec.Body.String())
	}
	var created struct {
		Code      string  `json:"code"`
		ExpiresAt *string `json:"expires_at"`
	}
	decode(t, rec, &created)
	if created.ExpiresAt == nil || *created.ExpiresAt != expires {
		t.Fatalf("expires_at = %v, want %s", created.ExpiresAt, expires)
	}

	// Invalid timestamp is rejected.
	rec = do(t, s, "POST", "/links", tok, map[string]any{
		"destination": "https://example.com",
		"expires_at":  "tomorrow",
	})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("bad expires_at = %d, want 400", rec.Code)
	}

	// PATCH omitting expires_at keeps it.
	rec = do(t, s, "PATCH", "/links/"+created.Code, tok, map[string]any{
		"destination": "https://example.com/v2",
		"remark":      "edited",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("patch keep = %d, body %s", rec.Code, rec.Body.String())
	}
	decode(t, rec, &created)
	if created.ExpiresAt == nil || *created.ExpiresAt != expires {
		t.Fatalf("omitted expires_at changed to %v", created.ExpiresAt)
	}

	// PATCH with null clears it.
	rec = do(t, s, "PATCH", "/links/"+created.Code, tok, map[string]any{
		"destination": "https://example.com/v2",
		"remark":      "edited",
		"expires_at":  nil,
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("patch clear = %d, body %s", rec.Code, rec.Body.String())
	}
	decode(t, rec, &created)
	if created.ExpiresAt != nil {
		t.Fatalf("expires_at = %v, want null", created.ExpiresAt)
	}

	// A link without expiry reports null.
	rec = do(t, s, "POST", "/links", tok, map[string]any{"destination": "https://example.com/plain"})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create plain = %d, body %s", rec.Code, rec.Body.String())
	}
	var plain map[string]any
	decode(t, rec, &plain)
	if v, ok := plain["expires_at"]; !ok || v != nil {
		t.Fatalf("plain expires_at = %v (present %v), want null", v, ok)
	}
}

func TestStartsAtLifecycle(t *testing.T) {
	s := newTestServer(t)
	_, tok := newUser(t, s, "alice", false)
	starts := "2027-01-02T03:04:05Z"

	rec := do(t, s, "POST", "/links", tok, map[string]any{
		"destination": "https://example.com",
		"starts_at":   starts,
	})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create = %d, body %s", rec.Code, rec.Body.String())
	}
	var created struct {
		Code     string  `json:"code"`
		StartsAt *string `json:"starts_at"`
	}
	decode(t, rec, &created)
	if created.StartsAt == nil || *created.StartsAt != starts {
		t.Fatalf("starts_at = %v, want %s", created.StartsAt, starts)
	}

	// Invalid timestamp is rejected.
	rec = do(t, s, "POST", "/links", tok, map[string]any{
		"destination": "https://example.com",
		"starts_at":   "tomorrow",
	})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("bad starts_at = %d, want 400", rec.Code)
	}

	// PATCH omitting starts_at keeps it.
	rec = do(t, s, "PATCH", "/links/"+created.Code, tok, map[string]any{
		"destination": "https://example.com/v2",
		"remark":      "edited",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("patch keep = %d, body %s", rec.Code, rec.Body.String())
	}
	decode(t, rec, &created)
	if created.StartsAt == nil || *created.StartsAt != starts {
		t.Fatalf("omitted starts_at changed to %v", created.StartsAt)
	}

	// PATCH with null clears it.
	rec = do(t, s, "PATCH", "/links/"+created.Code, tok, map[string]any{
		"destination": "https://example.com/v2",
		"remark":      "edited",
		"starts_at":   nil,
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("patch clear = %d, body %s", rec.Code, rec.Body.String())
	}
	decode(t, rec, &created)
	if created.StartsAt != nil {
		t.Fatalf("starts_at = %v, want null", created.StartsAt)
	}

	// A link without start reports null.
	rec = do(t, s, "POST", "/links", tok, map[string]any{"destination": "https://example.com/plain"})
	if rec.Code != http.StatusCreated {
		t.Fatalf("create plain = %d, body %s", rec.Code, rec.Body.String())
	}
	var plain map[string]any
	decode(t, rec, &plain)
	if v, ok := plain["starts_at"]; !ok || v != nil {
		t.Fatalf("plain starts_at = %v (present %v), want null", v, ok)
	}
}
