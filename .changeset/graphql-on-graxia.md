---
"@alxia/graphql": minor
---

**Breaking.** `@alxia/graphql` runs on graxia (`@graxia/core` `^0.9.0`) instead of graphql-yoga. Read [Migrating to graxia](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/migrating-to-graxia.md) first: it is a `0.x` minor, so `^0.16` does not take it.

- **Peers**: `@graxia/core` `^0.9.0`, `@graxia/graphiql` `^0.2.3` (both required) and `graphql` `^17.1.0`. Install `@graxia/envelop` yourself to use Envelop plugins; `graphql-yoga` and `graphql-ws` are no longer used.
- **Schema and plugins**: `createSchema` comes from `@graxia/core` and is curried (`createSchema<Ctx>()({ … })`); plugins are graxia's (`definePlugin`, or `fromEnvelop`), and what a plugin's `onContext` adds counts in the schema's context check.
- **Removed**: `sameOrigin()`, `renderSandbox`, `logging`, `requestId`, `cors` and `SandboxOptions.pollForSchemaUpdates`. `maxTokens`, `maxNesting`, `parseCache` and `maskedErrors` are deprecated for `limits`, `caches` and `maskErrors`.
- **Refusals are graxia's**, each with a stable `extensions.code` (`GraxiaErrorCode` is re-exported as a type); CSRF checks are on by default. `bodyLimit`, or the app's earlier `bodyLimit()`, is graxia's `limits.bodyBytes`: a body past it is `413 BODY_TOO_LARGE`, a form or `application/graphql` body `415 UNSUPPORTED_MEDIA_TYPE`, and a bad limit, `0` included, throws `GraxiaConfigError: limits.bodyBytes must be a positive integer` before any route is declared.
- **`graphqlExecutor()`** resolves an aborted run to `{ errors: [{ extensions: { code: 'OPERATION_ABORTED' } }] }` instead of rejecting, returns plain errors, and has a `dispose()`. **`graphqlClient()`** sends graxia's CSRF header (`x-graphql-csrf: 1`) on a `GET`; `csrfHeader` names an app's own, `false` sends none.
- **WebSocket operations** are observed again (a line for `@alxia/logger`, a span for `@alxia/telemetry`), and graxia's own operation span is off by default (`telemetry: { operationSpans: false }`, kept under a `telemetry` object you pass), so each operation is one span.
- **The default IDE follows the app's dev flag**: GraphiQL is served when `alxia({ dev })` is on, else under `NODE_ENV=development`.
- New type `GraphQLContextInit<typeof app>` for a `context` factory that reads `serverContext`.
