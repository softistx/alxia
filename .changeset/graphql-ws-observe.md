---
"@alxia/graphql": minor
---

Observe each WebSocket operation again: a query, mutation or subscription over a socket is a line for `@alxia/logger` and a span for `@alxia/telemetry`, from graxia's `onExecute` and `onSubscribe` hooks and the operation's `signal`.

graxia's own operation span is off by default (`telemetry: { operationSpans: false }`), over HTTP too, so each operation is one span, `@alxia/telemetry`'s, with graxia's parse, validate and execute spans under it.
