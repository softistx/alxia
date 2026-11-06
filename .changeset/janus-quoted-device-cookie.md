---
'@alxia/janus': patch
---

`deviceOf` now parses the device cookie like `@softistx/janus` core's `deviceFromCookieHeader`: one pair of surrounding double quotes is dropped, then percent escapes are decoded (a malformed escape keeps the raw value), so a quoted or escaped value is still a known device instead of a new one on every sign-in.
