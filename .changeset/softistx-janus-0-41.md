---
'@alxia/janus': patch
---

Accepts `@softistx/janus` 0.41: the peer range is now `>=0.38.1 <0.42.0`, and the package is built against 0.41.0. `deviceOf` also drops one pair of surrounding double quotes from the device cookie, as core's `deviceFromCookieHeader` does, so a quoted value is still a known device. The package keeps its own device cookie helpers, since its peer floor (0.38.1) predates the core export.
