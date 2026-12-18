package domain

import "time"

// Link is the core entity: a globally unique Code that redirects to a
// Destination, served under the Base URL its Creator selected when creating
// it. A Link belongs to exactly one Team or is Personal (TeamID nil); its Team
// is fixed even if its Creator leaves or is removed from that Team.
type Link struct {
	Code        string `json:"code" gorm:"primaryKey"`
	BaseURL     string `json:"base_url"`
	Destination string `json:"destination"`
	Remark      string `json:"remark"`
	Disabled    bool   `json:"disabled"`
	// ForwardUTM appends the six recognized UTM parameters from a visitor's
	// short URL to the Destination on Redirect. Off by default.
	ForwardUTM bool `json:"forward_utm"`
	// ExpiresAt optionally stops the Link from redirecting once it passes;
	// nil means no expiry (ADR 0022). Expired Links are preserved and can be
	// restored by extending or clearing the timestamp.
	ExpiresAt *time.Time `json:"expires_at"`
	// StartsAt optionally delays the Link from redirecting until it arrives;
	// nil means no scheduling (ADR 0025). Scheduled Links are preserved and
	// become serveable when the timestamp arrives or is cleared.
	StartsAt *time.Time `json:"starts_at"`
	CreatedBy int64      `json:"created_by" gorm:"index"`
	TeamID    *int64     `json:"team_id" gorm:"index"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
}

// Expired reports whether the Link's expiry timestamp has passed. The
// boundary is inclusive: at ExpiresAt the Link is already expired.
func (l *Link) Expired(now time.Time) bool {
	return l.ExpiresAt != nil && !now.Before(*l.ExpiresAt)
}

// Scheduled reports whether the Link's start timestamp is still in the
// future. The boundary is inclusive: at StartsAt the Link is already live.
func (l *Link) Scheduled(now time.Time) bool {
	return l.StartsAt != nil && now.Before(*l.StartsAt)
}
