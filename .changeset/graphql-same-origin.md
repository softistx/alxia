---
'@alxia/graphql': minor
---

feat(graphql): `sameOrigin({ allow?, json?, refuse? })`, a Yoga plugin for a cookie-authenticated endpoint: a request whose `Origin` is not the endpoint's host (or one of `allow`), `Origin: null` included, and a `POST` that is not `application/json`, are answered 403 `FORBIDDEN` (no CORS header) before anything is parsed ([#719](https://github.com/softistx/alxia/issues/719))
