---
'@alxia/core': minor
---

`forwardedIp` takes an optional `secret: { header, value, appliesTo? }`: the forwarded address is honoured only from a trusted connection whose header holds the shared secret (SHA-256 digests compared with `timingSafeEqual`), and the connection's address answers otherwise. Like `trustProxy({ secret })`, it is validated when declared: an empty, unset, short or padded `value` and a reserved `header` throw `forwardedIp: secret.…`, so an unset variable never turns the check off (leave `secret` out to go without); `value` may be a list for a rotation. `appliesTo(url)` limits the check to some routes (every request by default). `@alxia/proxy` never forwards the secret header upstream. `ForwardedIpSecret` is exported.
