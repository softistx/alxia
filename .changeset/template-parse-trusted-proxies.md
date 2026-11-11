---
'@alxia/create': minor
---

feat(create): the `api` and `graphql` templates read `TRUSTED_PROXIES` with `@alxia/core`'s `parseTrustedProxies` instead of their own copy: the keyword `cloudflare` is now case-insensitive and an empty entry (`a,,b`) stops the app ([#674](https://github.com/softistx/alxia/issues/674))

A range that trusts every address (`0.0.0.0/0`, `::/0`, `::ffff:0:0/96`) and an entry written with a port now stop the app too, where the old template accepted `0.0.0.0/0`. A blank or unset `TRUSTED_PROXIES` still means no proxy.
