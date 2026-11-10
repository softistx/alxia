---
'@alxia/core': minor
---

feat(core): `cloudflareRanges` (Cloudflare's published IPv4 and IPv6 edge ranges, frozen) and `cloudflareRangesFetched`, for `trustProxy({ trusted: [...cloudflareRanges, '172.16.0.0/12'] })` behind Cloudflare and a reverse proxy; a "Behind Cloudflare and a reverse proxy" guide section and a troubleshooting entry; a nightly check that the lists have not changed ([#661](https://github.com/softistx/alxia/issues/661))
