---
'@alxia/graphql': minor
---

feat(graphql): `fieldRateLimit`, a Yoga plugin that counts every selection of chosen fields (aliases and fragments included) and consumes that cost on a limit keyed by the client (`ipv6Prefix` groups an IPv6 client by its network), answering 429 `RATE_LIMITED` (`code` names it otherwise) with `retryAfter`; `limitFromStore` adapts an `@alxia/rate-limit` store, `single` refuses a field written more than once ([#652](https://github.com/softistx/alxia/issues/652))
