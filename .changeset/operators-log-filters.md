---
"@softistx/alxia-operators": minor
---

The platform log takes one value or a list for each of `actor`, `action` and
`tenantId` (any value of a list matches, an empty list filters nothing, 100
distinct values at most), and `count(filter)` gives how many entries match.
`createPlatformLog` now returns a `CountingPlatformLog`; `PlatformLog` itself is
unchanged, so your own implementations still type-check. A `page` written by you
that reads `LogQuery`'s fields as strings must now accept lists too. No schema,
index or migration change, and cursors made before stay valid.

The log keeps holding identifiers and a role only, with no free-text note; the
guide says where to keep one.
