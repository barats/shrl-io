# Link transfer is rejected

Transferring a Link between Personal and a Team, or between Teams, is
permanently rejected. A Link's Team is fixed at creation (ADR 0009): the space
a Link is born in is its only home. This ADR records that the rejection is
deliberate and final — a future proposal must supersede both this ADR and
ADR 0009, and none is planned.

The v0.4.0 plan deferred transfer as "needs a superseding ADR first". We
looked at writing one and declined: transfer buys little (a Link created in
the wrong scope can be deleted and recreated, and team assignment at creation
already covers the real need), while it costs a permission-audit trail, cache
and API churn on the move, and a new class of surprise data movement between
visibility boundaries — the exact failure mode ADR 0009 was written to keep
out. Joining or leaving a Team never moves existing Links, and nothing else
does either.
