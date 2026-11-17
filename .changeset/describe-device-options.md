---
'@alxia/core': minor
---

`describeDevice(ua, { separator?, fallback? })` takes a separator in place of the English ` on ` and a fallback in place of an unknown agent's first 40 characters; `deviceKind(ua)` and `parseDevice(ua)` give the kind (`phone`, `tablet`, `computer`); and the new `@alxia/core/device` subpath exports them with no Node module, for a browser bundle. The default output is unchanged. Fixes #808.
