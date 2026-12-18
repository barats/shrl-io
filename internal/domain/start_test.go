package domain

import (
	"testing"
	"time"
)

func TestLinkScheduled(t *testing.T) {
	now := time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)
	at := now.Add(time.Hour)
	before := now.Add(-time.Hour)

	if (&Link{}).Scheduled(now) {
		t.Error("a link without starts_at is never scheduled")
	}
	if !(&Link{StartsAt: &at}).Scheduled(now) {
		t.Error("a link starting in the future is scheduled")
	}
	if (&Link{StartsAt: &now}).Scheduled(now) {
		t.Error("a link is live at the boundary timestamp")
	}
	if (&Link{StartsAt: &before}).Scheduled(now) {
		t.Error("a link whose start time passed is live")
	}
}
