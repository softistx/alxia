# @softistx/alxia-graphql

> Released as `@alxia/graphql` up to 0.18.5; `@softistx/alxia-graphql` from 0.19.0.

## 0.21.5

### Patch Changes

- [#1242](https://github.com/softistx/alxia/pull/1242) [`c0c43b4`](https://github.com/softistx/alxia/commit/c0c43b4f64d963707e6d8771d91616b9f658ceb4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The WebSocket handlers mark the promises they do not wait for; the behaviour is unchanged.

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.21.4

### Patch Changes

- [#1236](https://github.com/softistx/alxia/pull/1236) [`b69c53d`](https://github.com/softistx/alxia/commit/b69c53d0ccf8d3f95f7a52dc30fcd4a5f5199189) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Built and tested against `@softistx/telemetry` 0.5.2. The peer range is
  unchanged.

## 0.21.3

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.21.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.21.1

### Patch Changes

- [#1006](https://github.com/softistx/alxia/pull/1006) [`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `ctx.timeout(seconds)`: it gives the request being served `seconds` of idle time (`0` for none) through Bun's `server.timeout`, bound to the request Bun handed over. Under a `bodyLimit` `ctx.request` is a copy that Bun ignores, so `server.timeout(ctx.request, …)` did nothing there, and a GraphQL operation could not extend its own idle time. A resolver now calls `context.timeout(150)` (graphql forwards it in the server context). It does nothing without a server (`app.request`).
- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.21.0

### Minor Changes

- [#979](https://github.com/softistx/alxia/pull/979) [`f29b595`](https://github.com/softistx/alxia/commit/f29b595f0980836ae7eb3996a21fde70f20c6b04) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Admit `@softistx/graxia` `^0.20.0` and `@softistx/graxia-graphiql` `^0.5.0` as peers (now `^0.18.0 || ^0.19.0 || ^0.20.0` and `^0.4.0 || ^0.5.0`; graxia 0.16 and 0.17 are dropped). Nothing in alxia-graphql changes: graxia 0.20 only makes `createRouter` stricter, which it does not use, and graxia-graphiql 0.5 moves to GraphiQL 6, whose page policy carries `worker-src 'self'`. `@softistx/alxia-create`'s pinned peer ranges follow.
  
  Consumers still on `@softistx/graxia` 0.16 or 0.17 bump to 0.18 or later.

## 0.20.2

### Patch Changes

- [#964](https://github.com/softistx/alxia/pull/964) [`3b1120c`](https://github.com/softistx/alxia/commit/3b1120c186073263c181b1126faccdd325948503) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@softistx/graxia` peer to `^0.16.0 || ^0.17.0 || ^0.18.0`; the `graphql` template and `PEER_RANGES` follow, and new projects get graxia 0.18.

## 0.20.1

### Patch Changes

- [#946](https://github.com/softistx/alxia/pull/946) [`41d3e1b`](https://github.com/softistx/alxia/commit/41d3e1bf6285a5a21cd3259715e558585e9a4cbf) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graxia` 0.17: the peer range is now `^0.16.0 || ^0.17.0`.

## 0.20.0

### Minor Changes

- [#944](https://github.com/softistx/alxia/pull/944) [`0f005d6`](https://github.com/softistx/alxia/commit/0f005d6c4af6630916a15585efc9fcdfbd11b08e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Move to `@softistx/graxia` 0.16 and `@softistx/graxia-graphiql` 0.4: the peer ranges are now `^0.16.0` and `^0.4.0` (each graphiql release peers on one core minor), and the `@softistx/graxia-envelop` devDependency is `^0.2.1`. The migration guide and the troubleshooting page name the new pair.

## 0.19.0

### Minor Changes

- [#917](https://github.com/softistx/alxia/pull/917) [`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The packages move to the `@softistx` scope. Nothing else changes: same code, same API, same versions line.
  
  | Was                      | Is                                |
  | ------------------------ | --------------------------------- |
  | `@alxia/core`            | `@softistx/alxia`                 |
  | `@alxia/access`          | `@softistx/alxia-access`          |
  | `@alxia/cache`           | `@softistx/alxia-cache`           |
  | `@alxia/clavix`          | `@softistx/alxia-clavix`          |
  | `@alxia/compress`        | `@softistx/alxia-compress`        |
  | `@alxia/context-storage` | `@softistx/alxia-context-storage` |
  | `@alxia/cors`            | `@softistx/alxia-cors`            |
  | `@alxia/create`          | `@softistx/alxia-create`          |
  | `@alxia/di`              | `@softistx/alxia-di`              |
  | `@alxia/env`             | `@softistx/alxia-env`             |
  | `@alxia/events`          | `@softistx/alxia-events`          |
  | `@alxia/graphql`         | `@softistx/alxia-graphql`         |
  | `@alxia/i18n`            | `@softistx/alxia-i18n`            |
  | `@alxia/janus`           | `@softistx/alxia-janus`           |
  | `@alxia/jwt`             | `@softistx/alxia-jwt`             |
  | `@alxia/language`        | `@softistx/alxia-language`        |
  | `@alxia/logger`          | `@softistx/alxia-logger`          |
  | `@alxia/media`           | `@softistx/alxia-media`           |
  | `@alxia/modules`         | `@softistx/alxia-modules`         |
  | `@alxia/openapi`         | `@softistx/alxia-openapi`         |
  | `@alxia/proxy`           | `@softistx/alxia-proxy`           |
  | `@alxia/rate-limit`      | `@softistx/alxia-rate-limit`      |
  | `@alxia/react-router`    | `@softistx/alxia-react-router`    |
  | `@alxia/records`         | `@softistx/alxia-records`         |
  | `@alxia/redis`           | `@softistx/alxia-redis`           |
  | `@alxia/secure-headers`  | `@softistx/alxia-secure-headers`  |
  | `@alxia/telemetry`       | `@softistx/alxia-telemetry`       |
  | `@alxia/tenancy`         | `@softistx/alxia-tenancy`         |
  | `@alxia/zod`             | `@softistx/alxia-zod`             |
  
  To migrate, replace the dependencies in `package.json` and the imports in your code (`@alxia/core/testing` becomes `@softistx/alxia/testing`). The one-liner codemod is in `packages/core/docs/guide/migrating-from-alxia-scope.md`. `@softistx/alxia-graphql` now peers on `@softistx/graxia` `^0.15.0` and `@softistx/graxia-graphiql` `^0.3.0` (the renamed `@graxia/core` and `@graxia/graphiql`): move graxia in the same change. New projects from `bunx @softistx/alxia-create` get the new names. The old `@alxia/*` names are deprecated and receive no further releases.

### Patch Changes

- Updated dependencies [[`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89)]:
  - @softistx/alxia@0.28.0

## 0.18.5

### Patch Changes

- [#914](https://github.com/softistx/alxia/pull/914) [`6f511c9`](https://github.com/softistx/alxia/commit/6f511c9dce440cdb779db6a0ade9eaf6646e212c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@graxia/core` 0.14: the peer range adds `^0.14.0`. The migration guide and the troubleshooting page cover `init.connectionParams` and the `onParams` client-header check that must skip WebSocket operations.

## 0.18.4

### Patch Changes

- [#912](https://github.com/softistx/alxia/pull/912) [`45d27c3`](https://github.com/softistx/alxia/commit/45d27c3cb5734c0ff850c0c525146e0164cd498b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@graxia/core` peer to `^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`; the scaffolded app starts on `@graxia/core` `^0.13.0`.

## 0.18.3

### Patch Changes

- [#906](https://github.com/softistx/alxia/pull/906) [`9c6db5f`](https://github.com/softistx/alxia/commit/9c6db5f1f834add0649303a4599dda1be47bb3dd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@graxia/core` peer to `^0.10.0 || ^0.11.0 || ^0.12.0`; the scaffolded app starts on `@graxia/core` `^0.12.0`.

## 0.18.2

### Patch Changes

- [#903](https://github.com/softistx/alxia/pull/903) [`2e3a74a`](https://github.com/softistx/alxia/commit/2e3a74a97bb61985e0f5fbccfb351989490713b8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Over a socket, an operation under `@defer` or `@stream` now ends in the logger and the telemetry with its last payload (`errors` when a deferred fragment or streamed item failed), instead of `ok` at its first, and ends once, with the outcome so far, when its client leaves.

## 0.18.1

### Patch Changes

- [#895](https://github.com/softistx/alxia/pull/895) [`00a724a`](https://github.com/softistx/alxia/commit/00a724a85058d7d633da0bb8bf4ec5ebdf9bad79) Thanks [@SteveGT96](https://github.com/SteveGT96)! - accept @graxia/core 0.11

## 0.18.0

### Minor Changes

- [#893](https://github.com/softistx/alxia/pull/893) [`a8eeb0a`](https://github.com/softistx/alxia/commit/a8eeb0af20702fdd4c411a5a819b63d4087127aa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Require `@graxia/core` `^0.10.0` (peer and devDependency), `@graxia/graphiql` `^0.2.4` (peer and devDependency) and `@graxia/envelop` `^0.1.4` (devDependency): an error's `extensions.http.status` and headers set the HTTP response again, as under Yoga, and `errorHttp: false` turns it off. `freshPerMutation` accepts the array of resolver maps `createSchema` takes (`resolvers: R | readonly R[]`, merged by graxia, a field defined twice throws) and returns the same type it was given (an array stays an array). The migration guide names `janusGraxia` from `@softistx/janus-graphql` `>=0.36.0`, and `extensions['http']` under graphql 17 types.

## 0.17.0

### Minor Changes

- [#888](https://github.com/softistx/alxia/pull/888) [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08) Thanks [@SteveGT96](https://github.com/SteveGT96)! - **Breaking.** `@alxia/graphql` runs on graxia (`@graxia/core` `^0.9.0`) instead of graphql-yoga. Read [Migrating to graxia](https://github.com/softistx/alxia/blob/develop/packages/graphql/docs/migrating-to-graxia.md) first: it is a `0.x` minor, so `^0.16` does not take it.
  
  - **Peers**: `@graxia/core` `^0.9.0`, `@graxia/graphiql` `^0.2.3` (both required) and `graphql` `^17.1.0`. Install `@graxia/envelop` yourself to use Envelop plugins; `graphql-yoga` and `graphql-ws` are no longer used.
  - **Schema and plugins**: `createSchema` comes from `@graxia/core` and is curried (`createSchema<Ctx>()({ … })`); plugins are graxia's (`definePlugin`, or `fromEnvelop`), and what a plugin's `onContext` adds counts in the schema's context check.
  - **Removed**: `sameOrigin()`, `renderSandbox`, `logging`, `requestId`, `cors` and `SandboxOptions.pollForSchemaUpdates`. `maxTokens`, `maxNesting`, `parseCache` and `maskedErrors` are deprecated for `limits`, `caches` and `maskErrors`.
  - **Refusals are graxia's**, each with a stable `extensions.code` (`GraxiaErrorCode` is re-exported as a type); CSRF checks are on by default. `bodyLimit`, or the app's earlier `bodyLimit()`, is graxia's `limits.bodyBytes`: a body past it is `413 BODY_TOO_LARGE`, a form or `application/graphql` body `415 UNSUPPORTED_MEDIA_TYPE`, and a bad limit, `0` included, throws `GraxiaConfigError: limits.bodyBytes must be a positive integer` before any route is declared.
  - **`graphqlExecutor()`** resolves an aborted run to `{ errors: [{ extensions: { code: 'OPERATION_ABORTED' } }] }` instead of rejecting, returns plain errors, and has a `dispose()`. **`graphqlClient()`** sends graxia's CSRF header (`x-graphql-csrf: 1`) on a `GET`; `csrfHeader` names an app's own, `false` sends none.
  - **WebSocket operations** are observed again (a line for `@alxia/logger`, a span for `@alxia/telemetry`), and graxia's own operation span is off by default (`telemetry: { operationSpans: false }`, kept under a `telemetry` object you pass), so each operation is one span.
  - **The default IDE follows the app's dev flag**: GraphiQL is served when `alxia({ dev })` is on, else under `NODE_ENV=development`.
  - New type `GraphQLContextInit<typeof app>` for a `context` factory that reads `serverContext`.

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.16.5

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.16.4

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.16.3

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.16.2

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.16.1

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.16.0

### Minor Changes

- [#720](https://github.com/softistx/alxia/pull/720) [`cfa3c5e`](https://github.com/softistx/alxia/commit/cfa3c5e3b8a86de41000cf93f58a08854eb326ea) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(graphql): `sameOrigin({ allow?, json?, refuse? })`, a Yoga plugin for a cookie-authenticated endpoint: a request whose `Origin` is not the endpoint's host (or one of `allow`), `Origin: null` included, and a `POST` that is not `application/json`, are answered 403 `FORBIDDEN` (no CORS header) before anything is parsed ([#719](https://github.com/softistx/alxia/issues/719))

## 0.15.1

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.15.0

### Minor Changes

- [#656](https://github.com/softistx/alxia/pull/656) [`0053e74`](https://github.com/softistx/alxia/commit/0053e74be861db52fd407e7c10747935f60bdfae) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(graphql): `fieldRateLimit`, a Yoga plugin that counts every selection of chosen fields (aliases and fragments included) and consumes that cost on a limit keyed by the client (`ipv6Prefix` groups an IPv6 client by its network), answering 429 `RATE_LIMITED` (`code` names it otherwise) with `retryAfter`; `limitFromStore` adapts an `@alxia/rate-limit` store, `single` refuses a field written more than once ([#652](https://github.com/softistx/alxia/issues/652))

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.14.0

### Minor Changes

- [#545](https://github.com/softistx/alxia/pull/545) [`f2c0a79`](https://github.com/softistx/alxia/commit/f2c0a791963a3b351fd33806b137aa7f0e276701) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `graphqlExecutor(options)`, which runs a query or a mutation in process through the same Yoga setup as `graphql()` (plugins, `maxTokens`, `maxNesting`, the parse cache, error masking) with a server context the caller gives, for an MCP tool or a job.

## 0.13.3

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.13.2

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.13.1

### Patch Changes

- [#453](https://github.com/softistx/alxia/pull/453) [`34545be`](https://github.com/softistx/alxia/commit/34545be15d098e63aba397400f2d5545b7436930) Thanks [@SteveGT96](https://github.com/SteveGT96)! - On `graphql-yoga` 6, never believe a client-sent `x-request-id`: the endpoint sets `requestId: false` (an app that turns it on keeps `trustHeader: false`), so the header is neither echoed in the response nor logged. `logging` now defaults to `'warn'`, so Yoga 6's per-request INFO "Request processed" line is off unless asked for. Yoga 5 ignores `requestId`; the `'warn'` logging default applies on both majors, so apps which never set `logging` stop seeing Yoga's info lines (pass `logging: true` or `'info'` to get them back).

## 0.13.0

### Minor Changes

- [#450](https://github.com/softistx/alxia/pull/450) [`1718958`](https://github.com/softistx/alxia/commit/1718958a0326dbd6dc0b43fa011cff6f2c9c2cd8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `graphql-yoga` 6 as a peer: the range is now `^5.16.0 || ^6.0.0`, and `@alxia/create` writes the same range. No change in the package's source. Both majors are verified in CI: the required job runs the specs on Yoga 6, the "Floor peers" job on Yoga 5.16 with the 3.x `@graphql-yoga/plugin-*`.
  
  Yoga 6 changes its `logging` option: a custom logger must be a `@graphql-hive/logger` `Logger`, no longer a bare `{ debug, info, warn, error }` object (`log.child is not a function`). See the troubleshooting page.

## 0.12.0

### Minor Changes

- [#426](https://github.com/softistx/alxia/pull/426) [`95141cc`](https://github.com/softistx/alxia/commit/95141cc10548abf824928f43b13831d15b82ae8a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `boundedStream(source, { idleMs, totalMs, checkEveryMs, checkDebounceMs?, check, mapError?, signal? })`: wraps a subscription's async iterable so it ends cleanly after an idle period and after a total lifetime, re-runs `check` every `checkEveryMs` (also while idle) and before an event when the last check is old enough, throws `mapError(error)` when `check` fails or the source itself throws, and calls the source's `return()` at once on disconnect or any end.

## 0.11.2

### Patch Changes

- [#406](https://github.com/softistx/alxia/pull/406) [`fa09b42`](https://github.com/softistx/alxia/commit/fa09b428690e74b3d3416aa08ec09e8ea5aa71ce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document that Bun's default `idleTimeout` (10 s) resets an idle SSE subscription before Yoga's first 12 s ping, and the `idleTimeout: 30` fix, in the subscriptions guide and troubleshooting.
- Updated dependencies [[`fa09b42`](https://github.com/softistx/alxia/commit/fa09b428690e74b3d3416aa08ec09e8ea5aa71ce)]:
  - @alxia/core@0.17.1

## 0.11.1

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.11.0

### Minor Changes

- [#365](https://github.com/softistx/alxia/pull/365) [`fd257a5`](https://github.com/softistx/alxia/commit/fd257a56a968b04efcac012502e2dc01f3805cc5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clearRequestCache(request)` empties what `oncePerRequest` kept for a request, and `freshPerMutation(resolvers)` wraps every function of `Mutation` to call it first: each root mutation field of an operation starts with an empty cache (its sub-fields still share it), so `updateDepartment` then `updateWard { department { name } }` shows the new name, while a query keeps one cache for the whole request. Additive.

## 0.10.0

### Minor Changes

- [#362](https://github.com/softistx/alxia/pull/362) [`399f4dc`](https://github.com/softistx/alxia/commit/399f4dc69d073b2d3bd7f1325aa9474119c7a7ad) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `oncePerRequest(request, key, load)` loads a value at most once per request object and key, and releases it with the object (a `WeakMap`): the category of twenty items, or one DataLoader per request and key, `oncePerRequest(context, 'categories', () => new DataLoader(load))`, with no dependency added. A `load` that throws or returns a rejected promise is not kept. Additive.

## 0.9.2

### Patch Changes

- [#342](https://github.com/softistx/alxia/pull/342) [`10a27ed`](https://github.com/softistx/alxia/commit/10a27edf358bba5188a5ec59d37d5031a273b0df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The endpoint leaves a limit inherited from the app's `bodyLimit()` where that call stands, so core refuses a declared oversize body there, before the middlewares after it. Only the `bodyLimit` option, or the 1 MiB default when nothing is inherited, gives the endpoint's `POST` a limit of its own. A declared oversize `POST` now gets core's 413, without the headers Yoga's plugins set (for example `Cache-Control: no-store`); a chunked body keeps them. Needs `@alxia/core` 0.16.0.
- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.9.1

### Patch Changes

- [#327](https://github.com/softistx/alxia/pull/327) [`cc0bc60`](https://github.com/softistx/alxia/commit/cc0bc60f0418bd50895e54541e591ff4d82fa0e7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - docs: complete the limits docs: the headers of a 413, `maxNesting` in the README, the production guide and the WebSocket guide, and the troubleshooting entry for a document too deeply nested to parse.

## 0.9.0

### Minor Changes

- [#325](https://github.com/softistx/alxia/pull/325) [`b887115`](https://github.com/softistx/alxia/commit/b887115c2315090a45058c3059c3844452c643af) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `graphql()` now refuses a document nested too deeply with a GraphQL error, not a 500.
  
  - **A document may nest 1 000 levels by default (`maxNesting`).** graphql-js
    parses by recursion, so a query nested a few thousand levels deep
    (`{ a { a { …`) overflowed the stack while still under `maxTokens`, and
    answered a 500 `Unexpected error.` that was logged. It is now refused
    before the parser recurses into it, as `GRAPHQL_PARSE_FAILED` (400 under
    `application/graphql-response+json`), over POST, GET, a batch and a
    WebSocket, and nothing is logged. A document that still overflows the stack
    is refused the same way.
  - **A document nested past 1 000 levels worked before on a runtime whose
    stack allowed it and is refused now.** Raise it with `maxNesting: 2_000`, or
    turn the check off with `maxNesting: false`. An invalid `maxNesting` throws a
    `TypeError` where `graphql()` is declared.

- [#316](https://github.com/softistx/alxia/pull/316) [`e4a0cc9`](https://github.com/softistx/alxia/commit/e4a0cc9e5fd84bf33250d696e2ab7d5a56577ce8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `graphql()` now limits the body of a `POST`, and its 413 keeps Yoga's headers.
  
  - **A `POST` body may hold 1 MiB by default (`bodyLimit`).** A bigger body is
    refused with core's 413 before Yoga reads it. **A body over 1 MiB worked
    before and is refused now.** An app that declared its own `bodyLimit()`
    before `graphql()` keeps that limit. To change it, give
    `graphql(app, { schema, bodyLimit: 5 * 1024 * 1024 })`; a mutation that
    takes a file by `multipart` needs a larger one. An invalid value throws a
    `TypeError` where `graphql()` is declared.
  - **The 413 carries the headers Yoga's plugins set.** A `Cache-Control:
    no-store` set from an `onResponse` hook was missing from it. Its body and
    `content-type` stay core's, in the app's error format.
  - **A form-urlencoded or `application/graphql` body past the limit logs no
    stack trace.** Yoga used to print the error twice for these content types.

- [#315](https://github.com/softistx/alxia/pull/315) [`8edb1fd`](https://github.com/softistx/alxia/commit/8edb1fd51aaff6d4099ee057ea32bf836ac9ec16) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `graphql()` now bounds what it parses and keeps.
  
  - **A document may hold 15 000 tokens by default (`maxTokens`).** A longer
    query is refused by the parser before anything runs, as `GRAPHQL_PARSE_FAILED`
    with `Document contains more than 15000 tokens`: HTTP 400 under
    `application/graphql-response+json`, 200 with `errors` under
    `application/json`. It covers `POST`, `GET`, each operation of a batch and
    each operation over WebSocket. **A query over 15 000 tokens worked before
    and is refused now.** The introspection query is 163 tokens and a large
    screen query a few thousand, so most clients are unaffected. To opt out, give
    `maxTokens: false`, or raise it with `maxTokens: 30_000`.
  - **The parse cache is bounded by weight (`parseCache`).** Yoga's own keeps up
    to 1 024 documents of any size, which holds gigabytes for distinct large
    queries. Each endpoint now keeps 64 MiB of parsed documents (1 024 documents
    at most, one hour), weighed by its tokens and bytes. Size it with
    `parseCache: { maxBytes, max, ttl }`, or turn it off with `parseCache: false`.
    An app that gives Yoga's `parserAndValidationCache` keeps its own cache;
    giving it together with `parseCache` throws where `graphql()` is declared.
  - **Invalid options throw at declaration.** A `maxTokens` or `parseCache`
    value of the wrong kind throws a `TypeError` where `graphql()` is declared.

## 0.8.3

### Patch Changes

- [#313](https://github.com/softistx/alxia/pull/313) [`648ddb8`](https://github.com/softistx/alxia/commit/648ddb8f7423d0b7698737271c84ff204eba6e71) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A streamed response (SSE, multipart) no longer leaves a listener on the server's shutdown signal; a client asking for `text/event-stream` on plain queries could grow the process's memory without bound.

## 0.8.2

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.8.1

### Patch Changes

- [#249](https://github.com/softistx/alxia/pull/249) [`bba20c7`](https://github.com/softistx/alxia/commit/bba20c753670a01f72ce611cd726aa684755203f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Their specs now run against `@nxgt/telemetry` 0.2.2 and `@nxgt/i18n` 3.1.0, npm's latest. Nothing changes for consumers: the peer ranges are unchanged.

## 0.8.0

### Minor Changes

- [#225](https://github.com/softistx/alxia/pull/225) [`dfd7814`](https://github.com/softistx/alxia/commit/dfd7814bba5041f0af7519e3a9efdf9eb5d4189c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `graphqlClient` from `@alxia/graphql/testing` sends a `GET` and a persisted operation. `method: 'GET'` (per call, or on the client) puts `query`, `operationName` and, as JSON, `variables` and `extensions` in the URL. `persisted` is the hash of a registered operation, sent as `extensions.persistedQuery` (the shape `@graphql-yoga/plugin-persisted-operations` reads by default) with the document or, with `query({ persisted })`, alone, so an app that allows only persisted operations can be tested; `extensions` is sent as given, for an app that reads an id of its own. The client adds no CSRF header: put the app's in `headers`.

### Patch Changes

- Updated dependencies [[`12952ed`](https://github.com/softistx/alxia/commit/12952ed6915a9aeb616eca6f7fbf1326bbe995da), [`264328d`](https://github.com/softistx/alxia/commit/264328da1f909b8f6320ab8f10fdc9fc174f90ff)]:
  - @alxia/core@0.14.1

## 0.7.1

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.7.0

### Minor Changes

- [#213](https://github.com/softistx/alxia/pull/213) [`2a77131`](https://github.com/softistx/alxia/commit/2a771316ce53a46d33df0dec11a77568f7990891) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `graphqlClient(app, { path?, headers? })` in `@alxia/graphql/testing`: it POSTs a query, its variables, operation name and headers to the endpoint in process through `app.fetch`, with no server, and resolves to `{ status, data, errors, response }`. A string or a `TypedDocumentNode` (or `graphql`'s `TypedQueryDocumentNode`) is accepted and types the answer. It is a subpath, so the main entry and a production bundle do not carry it.

### Patch Changes

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the testing guide says `app` can be anything with a `fetch(Request)`, and the roadmap versions the test client as 0.7.0.
- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.6.4

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.6.3

### Patch Changes

- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0

## 0.6.2

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b)]:
  - @alxia/core@0.10.0

## 0.6.1

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0

## 0.6.0

### Minor Changes

- [#182](https://github.com/softistx/alxia/pull/182) [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Tell the observers around a `ws: true` upgrade of each operation on the socket, from its `subscribe` message to its end, with its type, its name and whether it was answered with errors: `@alxia/logger` writes a line for each, `@alxia/telemetry` a span.

### Patch Changes

- [#184](https://github.com/softistx/alxia/pull/184) [`e17dfd8`](https://github.com/softistx/alxia/commit/e17dfd8889e6900ba4394e0a15dd96b9ac78f33c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A body past core's `bodyLimit` is answered with core's 413 (problem+json under `errors: 'problem'`), with a `Content-Length` or chunked, instead of Yoga's 400 "POST body sent invalid JSON."; and Yoga's 400 for a request it cannot parse no longer carries the parser's error in `extensions.originalError`.

- [#178](https://github.com/softistx/alxia/pull/178) [`f08d901`](https://github.com/softistx/alxia/commit/f08d901ea5dd553a029382b6f18460306d1a1ae5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A guide page, "Harden a GraphQL API for production": rate limiting the endpoint (by viewer, or by `forwardedIp` behind a proxy; a batch is one request), depth limits, introspection off outside development with `isDev`, masked errors and the `GraphQLError`s a client may read, `bodyLimit` (Yoga answers a body past it with a 400), CSRF for a cookie session, and persisted operations, each snippet type-checked and run in the GraphQL recipe.
- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.5.0

### Minor Changes

- [#172](https://github.com/softistx/alxia/pull/172) [`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The endpoint reports each operation it executes or subscribes to, its type and its name, to the middlewares around it, through a Yoga plugin added after the app's own: `@alxia/logger` and `@alxia/telemetry` now say `GetNotes` where every call was an anonymous `POST /graphql`. A batched body reports each operation; a request refused before it executes, and an operation over `ws: true`, report none. Needs `@alxia/core` with `reportOperation`.

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.4.0

### Minor Changes

- [#164](https://github.com/softistx/alxia/pull/164) [`4b75042`](https://github.com/softistx/alxia/commit/4b75042a6eca327856254d7864ad27cae6cb11d9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Serve GraphQL over WebSocket with `ws: true`: the `graphql-transport-ws` protocol of `graphql-ws`, an optional peer, the default of Apollo Client's `GraphQLWsLink` and urql's `subscriptionExchange`, at the endpoint's path beside server-sent events. The upgrade runs the app's middlewares, so a guard refuses the socket and a resolver reads what they added; each operation runs through Yoga's plugins, with the client's `connectionParams` in its context (`GraphQLWsContext`); a shutdown closes the sockets with 1001 and completes their subscriptions. `ws: { path, keepAlive }` moves the socket or spaces its pings.

## 0.3.1

### Patch Changes

- [#161](https://github.com/softistx/alxia/pull/161) [`4f2daa4`](https://github.com/softistx/alxia/commit/4f2daa4da46fc0f6b50bd4a984ecd6f8a496cced) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document batching with DataLoader (the N+1 problem) in the context guide: loaders built per request in the `context` option and typed through `GraphQLContext`, and why they must not outlive the request.
- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0

## 0.3.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A subscription over server-sent events, or an incremental delivery, ends when the app starts shutting down — `@alxia/core`'s `shutdownSignal` — so the graceful shutdown of `listen` answers the queries in flight and exits without waiting for it until `shutdownTimeout`. The docs say how GraphQL errors stay in `errors[]`, inside a 200, under core's `errors: 'problem'`, which applies to the HTTP layer around the endpoint, and show `health()` beside it.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - GraphiQL follows the serving app's dev switch: by default it answers a browser in dev alone (`NODE_ENV=development`, or `alxia({ dev: true })`), and nothing outside it — it used to be on everywhere unless `ide: false`. `ide: 'graphiql'` serves it everywhere, as before. Its page's `Content-Security-Policy` allows exactly the pinned `https://unpkg.com/@graphql-yoga/graphiql@<version>/` folder the page loads from, for its scripts, styles, fonts and the Monaco workers it fetches (which the old `connect-src 'self'` blocked), instead of all of unpkg.com, and adds `frame-ancestors 'none'`.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: `graphql()` is typed by `Alxia<Ctx, Prefix>`, without the removed `Shortcuts` parameter. A guard before the endpoint is any `(ctx, next)` middleware given to `use`, `bearer()` among them, and what it passes `next` is typed into the resolvers; the docs show it.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core`'s dev comfort: the endpoint's handler is named `graphql`, so the dev route table shows `GET /graphql … → graphql` and `POST /graphql … → graphql`. A resolver's error stays in Yoga's `errors[]`, and the dev error page never replaces it.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/core@0.5.0

## 0.2.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Typed against `@alxia/core`'s `Alxia<Ctx, Prefix, Shortcuts>`, which has no route table any more: `session()`, `secureHeaders({ nonce: true })`, `contextStorage()`, `graphql()`, `reactRouter()` and `FreshApp` drop its `Routes` argument. `@alxia/graphql` no longer exports `GraphQLRoutes`, the route table entry of its endpoint.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the current forms throughout (`plugin(app)`, middlewares rather than the deprecated hooks), the exact compiler messages, a group's middlewares running on the requests under its prefix, and `settle` no longer swallowing an error.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples give the package middlewares to `use` — `app.use(logger())`, `app.use(bearer({ jwt }))` — the request hooks being deprecated. `alxiaOf(context)` types `route` as the catch-all's `string`, `BaseContext.route` being `string | undefined` now.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.
- Updated dependencies [[`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd)]:
  - @alxia/core@0.4.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`56ffcb9`](https://github.com/softistx/alxia/commit/56ffcb93a5155568ec002ab6fee332369bac3f30), [`a01ebed`](https://github.com/softistx/alxia/commit/a01ebed5745c5f863193f54bea8172abf51df85b), [`c9d43b7`](https://github.com/softistx/alxia/commit/c9d43b78f5ea9137e9ba56621e7ad89095621cff), [`f9a0ae7`](https://github.com/softistx/alxia/commit/f9a0ae7de698a63a94bb4aa4dfc2af33303827f2), [`8beb606`](https://github.com/softistx/alxia/commit/8beb606f81aa02bbdd068a674fa13385c4e52183)]:
  - @alxia/core@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`d0eaf4a`](https://github.com/softistx/alxia/commit/d0eaf4a21354ae86f5ec6959cb06e796e750d086), [`26ea5c1`](https://github.com/softistx/alxia/commit/26ea5c1e985ac7fcb819b10fc4d847f7b55f9709), [`eab8ca4`](https://github.com/softistx/alxia/commit/eab8ca4eff8ab407abe3801d15e4f5c6df23a735)]:
  - @alxia/core@0.2.0

## 0.1.0

### Minor Changes

- [`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce) The first release of alxia: a zero-dependency, type-safe HTTP framework for Bun, its typed client, its OpenAPI document, its Zod and GraphQL Yoga integrations, its plugins, and its adapters to the nxgt suite: telemetry, Redis and janus.

### Patch Changes

- Updated dependencies [[`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce)]:
  - @alxia/core@0.1.0
