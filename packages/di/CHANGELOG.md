# @softistx/alxia-di

> Released as `@alxia/di` up to 0.2.10; `@softistx/alxia-di` from 0.3.0.

## 0.3.4

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.3.3

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.3.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.3.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.3.0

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

## 0.2.10

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.2.9

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.2.8

### Patch Changes

- [#852](https://github.com/softistx/alxia/pull/852) [`2bfae4e`](https://github.com/softistx/alxia/commit/2bfae4e0c609682311c845392b505e25e8a2e38b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Require `@softistx/di` ^0.3.1, its first public version on npmjs (0.3.0 was never public there).

## 0.2.7

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx` peers are read from npm.softistx.com: the install instructions of the README and docs name the new registry and its `NPM_REGISTRY_TOKEN`.

## 0.2.6

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.2.5

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.2.4

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.2.3

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.2.2

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.2.0

### Minor Changes

- [#563](https://github.com/softistx/alxia/pull/563) [`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer @softistx/mongo, @softistx/redis, @softistx/telemetry and @softistx/di (renamed from @nxgt/*, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/mongo` ^0.27.0 (tenancy, events), `@softistx/redis` ^0.14.0 (events, redis), `@softistx/telemetry` ^0.3.0 (telemetry) and `@softistx/di` ^0.3.0 (di) in place of the `@nxgt/*` packages, with a token that reads the private `@softistx` scope on GitHub Packages. Two copies of mongo (`@nxgt/mongo` beside `@softistx/mongo`) broke typechecks and `instanceof ConflictError`.

## 0.1.6

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.1.5

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.1.4

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.1.1

### Patch Changes

- [#222](https://github.com/softistx/alxia/pull/222) [`7b59591`](https://github.com/softistx/alxia/commit/7b595910d669cffc46317ccc07a6507cbab25f6d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The roadmap lists the request Scope, `expose` and `deps.lifecycle` as shipped in 0.1.0.
- Updated dependencies [[`12952ed`](https://github.com/softistx/alxia/commit/12952ed6915a9aeb616eca6f7fbf1326bbe995da), [`264328d`](https://github.com/softistx/alxia/commit/264328da1f909b8f6320ab8f10fdc9fc174f90ff)]:
  - @alxia/core@0.14.1

## 0.1.0

### Minor Changes

- [#219](https://github.com/softistx/alxia/pull/219) [`a7d59dd`](https://github.com/softistx/alxia/commit/a7d59dd02c9044bd70e331fa96e8330ebc1a6819) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Dependency injection for alxia on `@nxgt/di`. `di(container, { slots })` is a middleware: the routes after it read `scope`, a Scope of the Container created on its first `resolve` and disposed of once the route has answered, replied or thrown; `slots` is required exactly when the Container has Slots, and what it reads beyond the base context is required where the middleware stands. `deps.expose({ key: Token })` adds resolved values to the context of a group or a route, each Token checked against the Container, and must stand after its `di`. `app.plugin(deps.lifecycle)` disposes of the Container when the last app it was given to that started stops, read from the server `onStop` is given: the count is per Container, across every `di()` over it, so forks of one base and apps each with their own `di()` over one Container share it safely, and a `stop()` of an app that never listened disposes of nothing. Requires `@alxia/core` 0.14 or later, where `onStop` receives the server; its peer, `workspace:^`, is published as `^0.14.0`. `ScopeNotMountedError` (`DI_SCOPE_NOT_MOUNTED`) extends `DiError`.
