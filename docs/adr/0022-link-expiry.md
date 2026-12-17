# Link expiry: one optional timestamp, evaluated by the redirector from the cache

> **Status: accepted**

A Link gains one optional `ExpiresAt` timestamp (`expires_at` in JSON, UTC).
Once it passes, the Link is **Expired**: the redirector returns 404, records
no Visit, and the Link and its analytics are preserved. Expired is a distinct
state from Disabled — a Link can be both — and it is reversible: extending
`expires_at` into the future or clearing it restores redirects without
recreating the Link. There is no automatic deletion.

The redirector stays Redis-only (ADR 0001): the cached Link value carries
`expires_at`, and the redirector rejects an expired hit at serve time. A Redis
TTL on the key was rejected because the 5-minute cache warmer writes keys
without TTLs and would resurrect expired Links; checking the cached field is
exact to the second and needs no Postgres read.

The API accepts any valid RFC 3339 timestamp, including one in the past (the
Link is then immediately Expired). `PATCH` is three-state: an omitted
`expires_at` keeps the current value, `null` clears it, and a timestamp sets
it. Both the Internal and Auth APIs expose the field, keeping parity
(ADR 0016).

The `Expired` state is added to the domain vocabulary. Dashboard status counts
treat an enabled-but-expired Link as neither Active nor Disabled; the Link
list and detail show an Expired badge.

**Rejected alternatives:**

- `starts_at` / full scheduling — adds a second state axis and UI for little
  demand.
- Auto-deleting expired Links — destroys the Link and its analytics; reversible
  expiry matches how Disabled already works.
- A background sweeper evicting expired keys — needs another mover and still
  races the cache warmer; the redirector check is simpler and exact.
- Relying on Redis key TTLs — overwritten to no-TTL by the cache warmer.
