---
"@alxia/graphql": patch
---

Observe each WebSocket operation again: a query, mutation or subscription over a socket is a line for `@alxia/logger` and a span for `@alxia/telemetry`, from graxia's `onExecute` and `onSubscribe` hooks and the operation's `signal`.
