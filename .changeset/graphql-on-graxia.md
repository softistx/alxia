---
"@alxia/graphql": minor
---

BREAKING: `graphql()` and `graphqlExecutor()` run on `@graxia/core` instead of graphql-yoga. `@graxia/core` (^0.6.3), `@graxia/graphiql` (^0.2.0) and `graphql` (^17.1) are peers; `graphql-yoga` and `graphql-ws` are no longer used. `maxTokens`, `maxNesting` and `parseCache` still work, deprecated for `limits` and `caches`. `fieldRateLimit` and `limitFromStore` are re-exported from `@graxia/core`.

Migration:

- `logging`, `requestId` and `cors` are removed and throw a `TypeError` that names the fix. Unexpected failures go to graxia's `onUnexpected` (`console.error` by default, off when `NODE_ENV=production`); log requests with `@alxia/logger`; mount `@alxia/cors` before `graphql()`.
- `renderSandbox`, `SANDBOX_POLICY` and `sameOrigin()` are removed. Use `ide: 'apollo-sandbox'` and graxia's `csrf` option: the header check is on by default (a `GET` needs a header such as `x-graphql-csrf`), and `csrf: { sameOrigin: true }` adds the origin check (off by default).
- A WebSocket upgrade without a `graphql-transport-ws` subprotocol is answered 400, not closed with 4406. A binary frame closes the socket with 4400.
- The default IDE is GraphiQL while the app is in dev (`alxia({ dev })`, else `NODE_ENV=development`); `ide: 'graphiql'` serves it everywhere and `graphiql: false` adds none.
- `ws.keepAlive` must be a finite number from 1 to 2147483647, or `false`.
