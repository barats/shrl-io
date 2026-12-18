package cache

import (
	"context"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"

	"github.com/barats/shrl-io/internal/domain"
)

func testClient(t *testing.T) *redis.Client {
	t.Helper()
	rdb := miniredis.RunT(t)
	return redis.NewClient(&redis.Options{Addr: rdb.Addr()})
}

func TestLinkCachePutGet(t *testing.T) {
	c := NewLinkCache(testClient(t))
	ctx := context.Background()
	l := &domain.Link{BaseURL: "https://shrl.io", Code: "abc", Destination: "https://example.com/path?a=1", ForwardUTM: true}
	if err := c.Put(ctx, l); err != nil {
		t.Fatal(err)
	}
	got, ok, err := c.Get(ctx, "abc")
	if err != nil || !ok {
		t.Fatalf("Get: ok=%v err=%v", ok, err)
	}
	if got.Destination != "https://example.com/path?a=1" {
		t.Errorf("destination = %q", got.Destination)
	}
	if !got.ForwardUTM {
		t.Error("forward_utm should round-trip through the cache")
	}
}

func TestLinkCacheExpiryRoundTrips(t *testing.T) {
	c := NewLinkCache(testClient(t))
	ctx := context.Background()
	expires := time.Date(2027, 1, 2, 3, 4, 5, 0, time.UTC)
	l := &domain.Link{BaseURL: "https://shrl.io", Code: "abc", Destination: "https://example.com", ExpiresAt: &expires}
	if err := c.Put(ctx, l); err != nil {
		t.Fatal(err)
	}
	got, ok, err := c.Get(ctx, "abc")
	if err != nil || !ok {
		t.Fatalf("Get: ok=%v err=%v", ok, err)
	}
	if got.ExpiresAt == nil || !got.ExpiresAt.Equal(expires) {
		t.Fatalf("expires_at = %v, want %v", got.ExpiresAt, expires)
	}
	if got.Expired(expires.Add(-time.Second)) {
		t.Error("not expired before the timestamp")
	}
	if !got.Expired(expires) {
		t.Error("expired at the timestamp")
	}
}

func TestLinkCacheStartsAtRoundTrips(t *testing.T) {
	c := NewLinkCache(testClient(t))
	ctx := context.Background()
	starts := time.Date(2027, 1, 2, 3, 4, 5, 0, time.UTC)
	l := &domain.Link{BaseURL: "https://shrl.io", Code: "abc", Destination: "https://example.com", StartsAt: &starts}
	if err := c.Put(ctx, l); err != nil {
		t.Fatal(err)
	}
	got, ok, err := c.Get(ctx, "abc")
	if err != nil || !ok {
		t.Fatalf("Get: ok=%v err=%v", ok, err)
	}
	if got.StartsAt == nil || !got.StartsAt.Equal(starts) {
		t.Fatalf("starts_at = %v, want %v", got.StartsAt, starts)
	}
	if !got.Scheduled(starts.Add(-time.Second)) {
		t.Error("scheduled before the timestamp")
	}
	if got.Scheduled(starts) {
		t.Error("live at the timestamp")
	}
}

func TestLinkCacheDisabledEvicts(t *testing.T) {
	c := NewLinkCache(testClient(t))
	ctx := context.Background()
	if err := c.Put(ctx, &domain.Link{BaseURL: "https://shrl.io", Code: "abc", Destination: "https://example.com"}); err != nil {
		t.Fatal(err)
	}
	if err := c.Put(ctx, &domain.Link{BaseURL: "https://shrl.io", Code: "abc", Destination: "https://example.com", Disabled: true}); err != nil {
		t.Fatal(err)
	}
	if _, ok, err := c.Get(ctx, "abc"); err != nil || ok {
		t.Fatalf("disabled link should be evicted: ok=%v err=%v", ok, err)
	}
}
