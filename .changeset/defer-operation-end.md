---
'@alxia/graphql': patch
---

An operation under `@defer` or `@stream` now ends, in the logger and the telemetry, with its last payload (as `errors` when a deferred fragment or streamed item failed, or when the client left mid-stream) instead of `ok` at its first.
