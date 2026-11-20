---
"@alxia/graphql": minor
---

BREAKING: `graphql()` and `graphqlExecutor()` run on `@graxia/core` instead of graphql-yoga. `@graxia/core` (^0.6.3), `@graxia/graphiql` (^0.2.0) and `graphql` (^17.1) are peers; `graphql-yoga` and `graphql-ws` are no longer used. `maxTokens`, `maxNesting` and `parseCache` still work, deprecated for `limits` and `caches`. `renderSandbox`, `SANDBOX_POLICY`, `sameOrigin()` and the `cors`, `logging` and `requestId` options are removed; CSRF protection is on by default. `fieldRateLimit` and `limitFromStore` are re-exported from `@graxia/core`.
