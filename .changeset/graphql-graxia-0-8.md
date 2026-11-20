---
"@alxia/graphql": minor
"@alxia/telemetry": patch
"@alxia/create": patch
---

Adopt `@graxia/core` 0.8.0 (peer and dev `^0.8.0`, `@graxia/graphiql` `^0.2.2`) and drop the workarounds for graxia#135, #136 and #137: a socket's refused document is found through the `serverContext` graxia now gives `onValidate`, a subscription source that throws reaches `onResultChunk` as an error chunk, and `telemetry: { operationSpans: false }` replaces `telemetry: false`, so graxia's parse, validate and execute spans nest under `@alxia/telemetry`'s span instead of disappearing. The `graphql` template of `@alxia/create` moves to `@graxia/core` `^0.8.0`.

An install on `@graxia/core` 0.7 must move to 0.8: `^0.7.0` no longer satisfies the peer.

`@softistx/telemetry` is raised to `^0.5.0` (dev), and `@alxia/telemetry` accepts it as a peer beside 0.3 and 0.4 (additive).
