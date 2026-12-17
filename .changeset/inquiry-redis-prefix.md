---
'@softistx/alxia-inquiry': minor
---

Add an optional `redisPrefix` to the inquiry context. It prefixes the rate-limit and acknowledgment keys (`<prefix>:inquiry:<address>`, `<prefix>:inquiry:ack:<id>`) so they fit a Redis ACL user restricted to a key pattern. Without it the keys are unchanged.
