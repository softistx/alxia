---
'@alxia/react-router': minor
---

`sessionCookies` takes `challengeHostPrefix: true` to name the challenge cookie `__Host-<name>` instead of `__Secure-<name>` (with `secure`), so a sibling subdomain cannot plant a cookie of the same name. It needs `challengePath: '/'` and throws a `TypeError` otherwise; off by default.
