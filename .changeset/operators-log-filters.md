---
"@softistx/alxia-operators": minor
---

The platform log takes one value or a list for each of `actor`, `action` and
`tenantId` (any value of a list matches, an empty list filters nothing, 100
distinct values at most), and `count(filter)` gives how many entries match.
`createPlatformLog` now returns a `CountingPlatformLog`. The methods of
`PlatformLog` are unchanged, but the filter fields of `LogQuery` widened to
`string | readonly string[] | null`: your own implementation of `PlatformLog`
that reads `query.actor` (or `action`, `tenantId`) as a string adapts.

`null` is no filter, as `undefined` is, and any other value that is no string,
in a list or not, throws a `TypeError`. 0.3.0 did not treat `null` this way: its
types refused it, and passed anyway it matched entries with a `null` field on
MongoDB and nothing on PostgreSQL.

No schema, index or migration change, and cursors made before stay valid.

The log keeps holding identifiers and a role only, with no free-text note; the
guide says where to keep one.
