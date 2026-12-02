---
'@softistx/alxia-jwt': minor
'@softistx/alxia-clavix': patch
---

`bearer()` (and `clavix().bearer()`) now answers `503` with `{ "error": "unavailable", "reason": "keys_unavailable" }` instead of `401` when the issuer's signing keys cannot be fetched, with no `WWW-Authenticate`, so a BFF no longer reads it as an expired session. Invalid and expired tokens still answer `401`. `Bearer`'s reply type gains `Reply<503, UnavailableBody | UnavailableProblem>`; `@softistx/alxia-jwt` exports the new types `UnavailableBody` and `UnavailableProblem`, and `@softistx/alxia-clavix` exports `ClavixUnavailableBody` and `ClavixUnavailableProblem`. Fixes [#1011](https://github.com/softistx/alxia/issues/1011).
