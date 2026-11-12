---
'@alxia/react-router': minor
---

`/errors` exports `requireSameSite(request, from?)`, the same-site guard for any POST, a native form or JSON. It throws the 403 `Cross-site request refused` of `readJson` for `Origin: null`, a foreign `Origin` and a `Sec-Fetch-Site` of `cross-site` or `same-site`, reads headers only, and lets a request with neither header through. The reference origin is the request's own (right for multi-tenant hosts), or `{ origin }` (a string or getter), or a `jsonActions()` instance. The session steps' `samesitePost` is built on it.
