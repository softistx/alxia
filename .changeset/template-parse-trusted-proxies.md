---
'@alxia/create': minor
---

feat(create): the `api` and `graphql` templates read `TRUSTED_PROXIES` with `@alxia/core`'s `parseTrustedProxies` instead of their own copy: the keyword `cloudflare` is now case-insensitive and an empty entry (`a,,b`) stops the app ([#674](https://github.com/softistx/alxia/issues/674))
