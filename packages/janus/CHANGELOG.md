# @softistx/alxia-janus

> Released as `@alxia/janus` up to 0.4.16; `@softistx/alxia-janus` from 0.5.0.

## 0.5.6

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/janus` peer range now reaches 0.102 (`>=0.38.1 <0.103.0`).
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.5.5

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.5.4

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.5.3

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.5.2

### Patch Changes

- [#986](https://github.com/softistx/alxia/pull/986) [`923303e`](https://github.com/softistx/alxia/commit/923303eaadac45330a480c712385c330413d48ba) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@softistx/janus` up to 0.85 (peer range `>=0.38.1 <0.86.0`). Nothing in alxia-janus changes.

## 0.5.1

### Patch Changes

- [#922](https://github.com/softistx/alxia/pull/922) [`d32970d`](https://github.com/softistx/alxia/commit/d32970d816001007b0dcacb919e12b865cd04314) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@softistx/janus` up to 0.80.

## 0.5.0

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

## 0.4.16

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.4.15

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.4.14

### Patch Changes

- [#857](https://github.com/softistx/alxia/pull/857) [`5b48eb7`](https://github.com/softistx/alxia/commit/5b48eb7390f29fcfa723b89e33b56ce6e3a78785) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/janus` 0.77 in the peer range (`>=0.38.1 <0.78.0`).

## 0.4.13

### Patch Changes

- [#854](https://github.com/softistx/alxia/pull/854) [`073512c`](https://github.com/softistx/alxia/commit/073512c8563cea86eaffae730f94512a7a7c35db) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Move the `@softistx/*` peer ranges to versions published on npmjs (`i18n ^3.2.1`, `s3 ^0.13.1`, `janus` up to `<0.77.0`; the peers `image ^0.5.0 || ^0.6.0` and `telemetry ^0.3.0 || ^0.4.0` widen, with the devDependencies on `image 0.6.1` and `telemetry 0.4.x`); `@softistx/*` installs from npmjs with no scope entry or token.

## 0.4.12

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx` peers are read from npm.softistx.com: the install instructions of the README and docs name the new registry and its `NPM_REGISTRY_TOKEN`.

## 0.4.11

### Patch Changes

- [#840](https://github.com/softistx/alxia/pull/840) [`3128e1d`](https://github.com/softistx/alxia/commit/3128e1dabc73a8d40ebf203c0aa881e45ed5f1ce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/janus` 0.57 to 0.71
  
  The peer range is now `>=0.38.1 <0.72.0` (was `<0.57.0`), and the workspace is tested against `@softistx/janus` 0.71.0.

## 0.4.10

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.4.9

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.4.8

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.4.7

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.4.6

### Patch Changes

- [#724](https://github.com/softistx/alxia/pull/724) [`5df1172`](https://github.com/softistx/alxia/commit/5df11728d28e76f0b054f85d4e0dfad8b491c7ff) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peers `@softistx/janus` `>=0.38.1 <0.57.0` (was `<0.44.0`) and is tested against 0.56. janus 0.56's `MAGIC_LINK_DISABLED` (a `magicLink: { enabled: false }` instance refusing `magicLink.request`, `prepare` and `confirm`) is answered 404 by `janusErrors()` with the code alone; a spec covers it.

## 0.4.5

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.4.4

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.4.3

### Patch Changes

- [#643](https://github.com/softistx/alxia/pull/643) [`99201b7`](https://github.com/softistx/alxia/commit/99201b7c573a4b6ca953fa39f949f020e56a5e00) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/janus` 0.42 and 0.43 as a peer (`>=0.38.1 <0.44.0`); built and tested against 0.43.

## 0.4.2

### Patch Changes

- [#596](https://github.com/softistx/alxia/pull/596) [`29d576b`](https://github.com/softistx/alxia/commit/29d576b00ad7fe0be22e87ecc7460b7624970e2b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `deviceOf` now parses the device cookie like `@softistx/janus` core's `deviceFromCookieHeader`: one pair of surrounding double quotes is dropped, then percent escapes are decoded (a malformed escape keeps the raw value), so a quoted or escaped value is still a known device instead of a new one on every sign-in.

- [#595](https://github.com/softistx/alxia/pull/595) [`9422c19`](https://github.com/softistx/alxia/commit/9422c191a8118e3ef9cca0ef9ad8597d932b3eb3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@softistx/janus` 0.41: the peer range is now `>=0.38.1 <0.42.0`, and the package is built against 0.41.0.

## 0.4.1

### Patch Changes

- [#590](https://github.com/softistx/alxia/pull/590) [`6816d33`](https://github.com/softistx/alxia/commit/6816d33e2c1ff7413dafbb2ba182d9b440ec9635) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@softistx/janus` 0.40: the peer range is now `>=0.38.1 <0.41.0`, and the package is built against 0.40.0.

## 0.4.0

### Minor Changes

- [#564](https://github.com/softistx/alxia/pull/564) [`71d2458`](https://github.com/softistx/alxia/commit/71d2458a4bb7f45accf46d50cfb03dd6419023e1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peers @softistx/janus 0.38
  
  BREAKING CHANGE: `@alxia/janus` now peers `@softistx/janus` `>=0.38.1 <0.39.0` (0.38 adds social sign-in, new error codes and events; a `switch` over `JanusErrorCode` or `UserEventType` must handle the new members), and `@alxia/react-router` is built against 0.38.1.

- [#561](https://github.com/softistx/alxia/pull/561) [`c2ee865`](https://github.com/softistx/alxia/commit/c2ee865aaa2f5f82f742f8de6c35388daa3bae9b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peers @softistx/janus (renamed from @nxgt/janus, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/janus` ^0.38.1 in place of `@nxgt/janus`, with a token that reads the private `@softistx` scope on GitHub Packages.

## 0.3.18

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.3.17

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.3.16

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.3.15

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.3.14

### Patch Changes

- [#335](https://github.com/softistx/alxia/pull/335) [`24e9592`](https://github.com/softistx/alxia/commit/24e959270beac0f9ee994ee135450705f99c0b27) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Point to `@alxia/react-router/session` from the README and the roadmap: a BFF that calls a janus API, rather than running `@nxgt/janus`, takes its session from there.

## 0.3.13

### Patch Changes

- [#270](https://github.com/softistx/alxia/pull/270) [`efbcad2`](https://github.com/softistx/alxia/commit/efbcad2503acc431e8cf510ec2ed6398a8456df7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - widen the `@nxgt/janus` peer range to admit 0.29.

## 0.3.12

### Patch Changes

- [#268](https://github.com/softistx/alxia/pull/268) [`b336c85`](https://github.com/softistx/alxia/commit/b336c851aa36d276f4148f59d30ca7f05e3333eb) Thanks [@SteveGT96](https://github.com/SteveGT96)! - widen the `@nxgt/janus` peer range to admit 0.28.

## 0.3.11

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.3.10

### Patch Changes

- [#248](https://github.com/softistx/alxia/pull/248) [`748458c`](https://github.com/softistx/alxia/commit/748458ce340bfe091830c5eaf7b53512a08316d2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@nxgt/janus` from 0.17.1 up to 0.27 (the peer range was `^0.17.1`, which no 0.x minor beyond it satisfies), tested against 0.27.0 and 0.17.1. `janusErrors()` answers `MAIL_THROTTLED` (429, added in `@nxgt/janus` 0.18) with `retryAfter` in the body, as it does for a throttled sign-in; the `Retry-After` header was already set.

## 0.3.9

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.3.8

### Patch Changes

- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.3.7

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.3.6

### Patch Changes

- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0

## 0.3.5

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b)]:
  - @alxia/core@0.10.0

## 0.3.4

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0

## 0.3.3

### Patch Changes

- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.3.2

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.3.1

### Patch Changes

- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0

## 0.3.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The answers of `janusErrors()`, a required `session()` and `permission()` follow `@alxia/core`'s `alxia({ errors: 'problem' })`: RFC 9457 problems sent as `application/problem+json`, `janusErrors()`'s with `bodyOf(error)` — its `code` among them — as extensions and `Retry-After` kept. `JanusErrorProblem`, `UnauthenticatedProblem` and `PermissionRefusedProblem` type them, and each refusal's reply type is the union of the body and the problem; the default bodies are unchanged.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: the middleware's exported type is a plain `(ctx, next)` function, without `MiddlewareMark`, and `app.plugin(x())`, deprecated in 0.4, is gone: give the middleware to `use(...)`. The docs show the single form, and an error is answered by a `try`/`catch` middleware where they showed `onError`.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core`'s dev comfort: `session`, `permission` and `janusErrors` are marked with `markFactory`, so each, given uncalled, throws where it is declared, naming itself, rather than answering each request 500; the middleware each makes is a named function, which the dev route table shows.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/core@0.5.0

## 0.2.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The plugins that installed request hooks are middlewares, under the same factory names: `app.use(logger())`, `app.use(telemetry(…))`, `app.use(compress())`, `app.use(cors())`, `app.use(secureHeaders(…))`, `app.use(rateLimit(…))`, `app.use(cache(…))`, `app.use(idempotency(client, …))`, `app.use(contextStorage())`, `app.use(language(…))`, `app.use(createI18n(…))`, `app.use(bearer(…))`, and janus's `session()`, `permission()` and `janusErrors()`. `app.plugin(x())` keeps working, deprecated. Given to `use` first, the observers — logger, telemetry, secure-headers, cors, compress — see every response, a 404, an `onError` reply and a 500 included; cors answers a preflight to any path. A guard on the app (`bearer`, a required `session`, `rateLimit`) runs on a request no route matches too, before its 404. `janusErrors()` is a try/catch around what follows it: give it to `use` before `session()`. `idempotency` and `cache` let a request no route matches through, never kept. New types: `LoggerContext`, `TelemetryContext`, `SecureHeaders`, `RateLimit`, `CacheMiddleware`, `Bearer`, `JanusErrors`, `SessionMiddleware`.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The examples are written in `@alxia/core`'s middleware model: a route's body or query is validated by `validate({ … })` and its replies by `responds({ … })`, among its middlewares, in place of a schema before the handler.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the current forms throughout (`plugin(app)`, middlewares rather than the deprecated hooks), the exact compiler messages, a group's middlewares running on the requests under its prefix, and `settle` no longer swallowing an error.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Typed against `@alxia/core`'s `Alxia<Ctx, Prefix, Shortcuts>`, which has no route table any more: `session()`, `secureHeaders({ nonce: true })`, `contextStorage()`, `graphql()`, `reactRouter()` and `FreshApp` drop its `Routes` argument. `@alxia/graphql` no longer exports `GraphQLRoutes`, the route table entry of its endpoint.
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
