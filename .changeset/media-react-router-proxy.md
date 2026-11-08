---
'@alxia/react-router': minor
---

Add `@alxia/react-router/media`: `proxyMediaRead` and `proxyMediaWrite`, the `loader` and `action` of a `/media/*` resource route that relay `@alxia/media`'s routes on the app's own origin. Same-site check, the session's Bearer, an upload's declared length checked against the kind's `maxBytes` before the API is called, both bodies streamed, `Range`, `If-None-Match` and `If-Range` forwarded, the API's status passed through with an allowlist of its headers. A refusal of the proxy's own is `{ error: <code> }`, as the API's. `timeout` (60 000 ms) is the API's deadline to send its headers (504 `unavailable`), and a `PUT` with no `Content-Length` is a 411 `length_required` unless `allowUnsized` is set.
