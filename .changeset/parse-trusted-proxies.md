---
'@alxia/core': minor
---

feat(core): `parseTrustedProxies(raw)` turns a comma-separated env list into the entries `trustProxy` takes: trimmed, the keyword `cloudflare` (any case) expanded to `cloudflareRanges`, IPv4 and IPv6 addresses and CIDR ranges validated; an empty entry, an invalid one or a range that trusts every address throws an error naming it ([#674](https://github.com/softistx/alxia/issues/674))
