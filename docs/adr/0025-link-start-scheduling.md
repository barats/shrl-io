# Link start scheduling

> Companion to ADR 0022 (link expiry): the same mechanism with the sign
> flipped. One optional timestamp, one redirector check, one state.

A Link gains an optional `starts_at` timestamp (ADR 0025). Before it, the
redirector returns 404 without recording a Visit; at `starts_at` the Link is
already live. Scheduled Links are preserved with their analytics and become
serveable when the timestamp arrives, when it is moved into the past, or when
it is cleared — go-live is automatic and needs no cron or manual flip. Past
timestamps are allowed and mean an immediately live Link. **Scheduled** is a
distinct state from **Disabled** and **Expired**; a Link can be Disabled,
Expired, and Scheduled at once, and the dashboard's Active card counts only
Links that are none of the three.

`starts_at` travels in the cached Link JSON exactly like `expires_at`
(ADR 0022), so the redirector evaluates it to the second without touching
Postgres (ADR 0001), and the cache warmer keeps scheduled Links warm. PATCH
semantics mirror expiry: omitted keeps the current value, an explicit `null`
clears it, a timestamp replaces it; both APIs expose the field (ADR 0016).
