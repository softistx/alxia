---
'@alxia/graphql': patch
---

Over a socket, an operation under `@defer` or `@stream` now ends in the logger and the telemetry with its last payload (`errors` when a deferred fragment or streamed item failed), instead of `ok` at its first, and ends once, with the outcome so far, when its client leaves.
