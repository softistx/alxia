---
'@alxia/jwt': minor
---

feat(jwt): `ready()` on the JWKS verifier answers whether keys are loaded (a set within `cacheMs`, or stale within `staleMs` after a refetch attempt; with none it fetches and reports the outcome), never throwing, so a readiness check can tell a failed fetch from a success where `refresh()` hides it. `refresh()` is unchanged ([#706](https://github.com/softistx/alxia/issues/706))
