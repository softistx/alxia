---
'@alxia/react-router': minor
---

Add `@alxia/react-router/media`: `proxyMediaRead` and `proxyMediaWrite`, the `loader` and `action` of a `/media/*` resource route that relay `@alxia/media`'s routes on the app's own origin. Same-site check, the session's Bearer, an upload's declared length checked against the kind's `maxBytes` before the API is called, both bodies streamed, `Range`, `If-None-Match` and `If-Range` forwarded, the API's status and headers passed through.
