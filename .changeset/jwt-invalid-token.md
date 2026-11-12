---
'@alxia/jwt': patch
---

fix(jwt): `bearer()` sends `WWW-Authenticate: Bearer error="invalid_token"` when a token was given and refused (any `reason` but `missing`, `claims` included), as RFC 6750 section 3.1 asks; a request with no token keeps the bare `Bearer` ([#715](https://github.com/softistx/alxia/issues/715))
