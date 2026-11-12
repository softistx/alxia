---
"@alxia/janus": patch
---

Peers `@softistx/janus` `>=0.38.1 <0.57.0` (was `<0.44.0`) and is tested against 0.56. janus 0.56's `MAGIC_LINK_DISABLED` (a `magicLink: { enabled: false }` instance refusing `magicLink.request`, `prepare` and `confirm`) is answered 404 by `janusErrors()` with the code alone; a spec covers it.
