---
'@alxia/core': minor
---

`forwardedIp` takes an optional `secret: { header, value }`: with a `value`, the forwarded address is honoured only from a trusted connection whose header holds the shared secret (SHA-256 digests compared with `timingSafeEqual`), and the connection's address answers otherwise. `value: undefined` or `''` leaves the behaviour unchanged. `ForwardedIpSecret` is exported.
