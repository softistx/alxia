---
"@alxia/graphql": minor
---

Observe each WebSocket operation again: a query, mutation or subscription over a socket is a line for `@alxia/logger` and a span for `@alxia/telemetry`, from graxia's `onExecute` and `onSubscribe` hooks and the operation's `signal`.

graxia's own telemetry is now off by default (`telemetry: false`), over HTTP too, not only over a WebSocket, so each operation is one span: graxia's parse, validate and resolver spans are gone. Temporary, until graxia#137. Pass `telemetry: { … }` to `graphql()` to turn it back on (operations are then spanned twice until graxia adds `telemetry.operationSpans: false`).
