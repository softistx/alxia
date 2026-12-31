# @softistx/alxia-telemetry

> Released as `@alxia/telemetry` up to 0.9.4; `@softistx/alxia-telemetry` from 0.10.0.

## 0.10.5

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.10.4

### Patch Changes

- [#1236](https://github.com/softistx/alxia/pull/1236) [`b69c53d`](https://github.com/softistx/alxia/commit/b69c53d0ccf8d3f95f7a52dc30fcd4a5f5199189) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Built and tested against `@softistx/telemetry` 0.5.2. The peer range is
  unchanged.

## 0.10.3

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.10.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.10.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.10.0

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

## 0.9.4

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.9.3

### Patch Changes

- [#884](https://github.com/softistx/alxia/pull/884) [`ca1a821`](https://github.com/softistx/alxia/commit/ca1a8212c9d9989429f1f192db26e7d8a152abe9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts @softistx/telemetry ^0.5.0 as peer.
- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.9.2

### Patch Changes

- [#854](https://github.com/softistx/alxia/pull/854) [`073512c`](https://github.com/softistx/alxia/commit/073512c8563cea86eaffae730f94512a7a7c35db) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Move the `@softistx/*` peer ranges to versions published on npmjs (`i18n ^3.2.1`, `s3 ^0.13.1`, `janus` up to `<0.77.0`; the peers `image ^0.5.0 || ^0.6.0` and `telemetry ^0.3.0 || ^0.4.0` widen, with the devDependencies on `image 0.6.1` and `telemetry 0.4.x`); `@softistx/*` installs from npmjs with no scope entry or token.

## 0.9.1

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx` peers are read from npm.softistx.com: the install instructions of the README and docs name the new registry and its `NPM_REGISTRY_TOKEN`.

## 0.9.0

### Minor Changes

- [#831](https://github.com/softistx/alxia/pull/831) [`0ebce38`](https://github.com/softistx/alxia/commit/0ebce384d678c0d9424bd4e58d97829cbffe60bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `telemetry({ clientAddress: false })` leaves `client.address`, the caller's IP, off the server span, so an application that must not store IPs in traces no longer scrubs it in its own exporter. On by default: nothing changes without the option.

## 0.8.6

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.8.5

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.8.4

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.8.3

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.8.2

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.8.1

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.8.0

### Minor Changes

- [#563](https://github.com/softistx/alxia/pull/563) [`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer @softistx/mongo, @softistx/redis, @softistx/telemetry and @softistx/di (renamed from @nxgt/*, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/mongo` ^0.27.0 (tenancy, events), `@softistx/redis` ^0.14.0 (events, redis), `@softistx/telemetry` ^0.3.0 (telemetry) and `@softistx/di` ^0.3.0 (di) in place of the `@nxgt/*` packages, with a token that reads the private `@softistx` scope on GitHub Packages. Two copies of mongo (`@nxgt/mongo` beside `@softistx/mongo`) broke typechecks and `instanceof ConflictError`.

## 0.7.9

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.7.8

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.7.7

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.7.6

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.7.5

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.7.4

### Patch Changes

- [#249](https://github.com/softistx/alxia/pull/249) [`bba20c7`](https://github.com/softistx/alxia/commit/bba20c753670a01f72ce611cd726aa684755203f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Their specs now run against `@nxgt/telemetry` 0.2.2 and `@nxgt/i18n` 3.1.0, npm's latest. Nothing changes for consumers: the peer ranges are unchanged.

## 0.7.3

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.7.2

### Patch Changes

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the roadmap versions the public `server.port` behind `X-Forwarded-Port` as 0.7.2.

- [#210](https://github.com/softistx/alxia/pull/210) [`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document that `server.port` is the public port behind a trusted proxy that sends `X-Forwarded-Port`, read through core's `originalUrl(ctx)`.
- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.7.1

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.7.0

### Minor Changes

- [#197](https://github.com/softistx/alxia/pull/197) [`0795c96`](https://github.com/softistx/alxia/commit/0795c966499a5fc5b4b35311a6f65811afc9383d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Record `url.scheme`, `server.address` and `server.port` from core's `originalUrl(ctx)`: behind `alxia({ proxy: trustProxy(…) })`, a request a trusted TLS proxy forwarded is traced as `https` and the public host, not the app's own. Without `proxy`, or from a connection that is not a trusted proxy, nothing changes.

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

- [#182](https://github.com/softistx/alxia/pull/182) [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Trace a WebSocket upgrade with a span that ends with its answer, and, behind `@alxia/graphql`'s `ws: true`, each operation on the socket with a span of its own, a child of the upgrade's: named `subscription OnNote`, with `graphql.operation.*`, from its start to its end, an error when answered with errors.

### Patch Changes

- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.5.0

### Minor Changes

- [#172](https://github.com/softistx/alxia/pull/172) [`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The span of a GraphQL request follows OpenTelemetry's conventions: named `query GetNotes` (`mutation` for an anonymous one) with `graphql.operation.name` and `graphql.operation.type`, instead of `POST /graphql`. A batched body is `batch GetNotes,AddNote`, its name attribute listing every operation and no type. `http.route` stays. New exports `GRAPHQL_NAME` and `GRAPHQL_TYPE`. Needs `@alxia/core` with `operationOf`.

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.4.1

### Patch Changes

- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0

## 0.4.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: the middleware's exported type is a plain `(ctx, next)` function, without `MiddlewareMark`, and `app.plugin(x())`, deprecated in 0.4, is gone: give the middleware to `use(...)`. The docs show the single form, and an error is answered by a `try`/`catch` middleware where they showed `onError`.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core`'s dev comfort: `telemetry` is marked with `markFactory`, so given uncalled it throws where it is declared, naming itself, rather than answering each request 500; the middleware it makes is a named function, which the dev route table shows.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/core@0.5.0

## 0.3.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The plugins that installed request hooks are middlewares, under the same factory names: `app.use(logger())`, `app.use(telemetry(…))`, `app.use(compress())`, `app.use(cors())`, `app.use(secureHeaders(…))`, `app.use(rateLimit(…))`, `app.use(cache(…))`, `app.use(idempotency(client, …))`, `app.use(contextStorage())`, `app.use(language(…))`, `app.use(createI18n(…))`, `app.use(bearer(…))`, and janus's `session()`, `permission()` and `janusErrors()`. `app.plugin(x())` keeps working, deprecated. Given to `use` first, the observers — logger, telemetry, secure-headers, cors, compress — see every response, a 404, an `onError` reply and a 500 included; cors answers a preflight to any path. A guard on the app (`bearer`, a required `session`, `rateLimit`) runs on a request no route matches too, before its 404. `janusErrors()` is a try/catch around what follows it: give it to `use` before `session()`. `idempotency` and `cache` let a request no route matches through, never kept. New types: `LoggerContext`, `TelemetryContext`, `SecureHeaders`, `RateLimit`, `CacheMiddleware`, `Bearer`, `JanusErrors`, `SessionMiddleware`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New type `TelemetryMiddleware`, what `telemetry()` returns: a middleware adding `TelemetryContext`, with `.telemetry`. The options keep their name, `TelemetryPluginOptions`.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs no longer use `@alxia/client`, which is retired: alxia is OpenAPI spec first, and a typed client is generated from the API's OpenAPI document. The examples call the app with `app.request()`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.
- Updated dependencies [[`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd)]:
  - @alxia/core@0.4.0

## 0.2.0

### Minor Changes

- [#99](https://github.com/softistx/alxia/pull/99) [`7e3850c`](https://github.com/softistx/alxia/commit/7e3850c6201656173a8e306e9151d8eb971954c5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A streamed body (a page rendered as it goes, an event stream, a `ReadableStream` reply) now keeps its server span open until it has been sent: the span used to end when the handler returned the response, before the body. A body that fails midway now makes the span an error, with the stream's error as its exception, and a client that leaves midway adds an `http.response.aborted` event. A response with no body, or with a `Content-Length` header (which `@alxia/core` sets on every reply of a string, JSON, a buffer or a file), ends the span with the response, as before, and so does an unsampled one.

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
