---
'@alxia/graphql': minor
---

feat(graphql): `fieldRateLimit`, a Yoga plugin that counts every selection of chosen fields (aliases and fragments included) and consumes that cost on a limit keyed by the client, answering 429 `TOO_MANY_ATTEMPTS` with `retryAfter`; `limitFromStore` adapts an `@alxia/rate-limit` store, `single` refuses a field selected more than once ([#652](https://github.com/softistx/alxia/issues/652))
