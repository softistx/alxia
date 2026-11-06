---
'@alxia/janus': patch
---

`deviceOf` now drops one pair of surrounding double quotes from the device cookie, as `@softistx/janus` core's `deviceFromCookieHeader` does, so a quoted value is still a known device instead of a new one on every sign-in.
