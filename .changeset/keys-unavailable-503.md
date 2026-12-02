---
'@softistx/alxia-jwt': patch
'@softistx/alxia-clavix': patch
---

`bearer()` (and `clavix().bearer()`) answers `503` with `{ "error": "unavailable", "reason": "keys_unavailable" }` instead of `401` when the issuer's signing keys cannot be fetched, so a BFF no longer reads it as an expired session. Invalid and expired tokens still answer `401`. Fixes [#1011](https://github.com/softistx/alxia/issues/1011).
