---
"@alxia/graphql": minor
"@alxia/create": patch
---

**Breaking.** `@alxia/graphql` runs on graxia (`@graxia/core` ^0.9.0) instead of graphql-yoga. The peers become `@graxia/core`, `@graxia/graphiql` (required); install `@graxia/envelop` yourself to use Envelop plugins; `graphql-yoga` and `graphql-ws` are no longer used. `createSchema` comes from `@graxia/core` and is curried (`createSchema<Ctx>()({ … })`), plugins are graxia's (`definePlugin`, or `fromEnvelop`), CSRF checks are on by default, `sameOrigin()`, `renderSandbox`, `logging`, `requestId` and `cors` are removed, and `maxTokens`, `maxNesting`, `parseCache` and `maskedErrors` are deprecated for `limits`, `caches` and `maskErrors`. An inherited `bodyLimit(0)` is now refused before any route is declared. Read [Migrating to graxia](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/migrating-to-graxia.md); the create template follows the new peers.
