# @softistx/alxia-events

> Released as `@alxia/events` up to 0.2.5; `@softistx/alxia-events` from 0.3.0.

## 0.3.4

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia-modules@0.6.2
  - @softistx/alxia-tenancy@0.8.3

## 0.3.3

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer range includes 0.25.

## 0.3.2

### Patch Changes

- [#1184](https://github.com/softistx/alxia/pull/1184) [`1b236f2`](https://github.com/softistx/alxia/commit/1b236f255df5f4fbdecb5c1e121c7ae7383f6475) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `mongodb` peer accepts driver 8: `>=7.7.0 <9`. Driver 8 needs `@softistx/mongo` 0.36.0 or later, and Node 22.24 or later where the app runs on Node.
- Updated dependencies [[`1b236f2`](https://github.com/softistx/alxia/commit/1b236f255df5f4fbdecb5c1e121c7ae7383f6475)]:
  - @softistx/alxia-tenancy@0.8.2

## 0.3.1

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia-modules@0.6.1
  - @softistx/alxia-tenancy@0.8.1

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
  - @softistx/alxia-modules@0.6.0
  - @softistx/alxia-tenancy@0.8.0

## 0.2.5

### Patch Changes

- Updated dependencies [[`2cc502f`](https://github.com/softistx/alxia/commit/2cc502f4dce8bfec9c5596af118bcb4a35f69334)]:
  - @alxia/modules@0.5.0
  - @alxia/tenancy@0.7.4

## 0.2.4

### Patch Changes

- [#849](https://github.com/softistx/alxia/pull/849) [`ee67635`](https://github.com/softistx/alxia/commit/ee67635114685536129cd3b2900fb1ba3a89f30c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@softistx/mongo` peer to `>=0.27.0 <1` ([#847](https://github.com/softistx/alxia/issues/847)); the development dependency is 0.30.1.
- Updated dependencies [[`ee67635`](https://github.com/softistx/alxia/commit/ee67635114685536129cd3b2900fb1ba3a89f30c)]:
  - @alxia/tenancy@0.7.3

## 0.2.3

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer also accepts 0.19 to 0.24; the development dependency is 0.24.0. Nothing in `@alxia/events` changes, and the `@softistx` scope is read from npm.softistx.com.
- Updated dependencies [[`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b)]:
  - @alxia/tenancy@0.7.2

## 0.2.2

### Patch Changes

- Updated dependencies [[`3f05a27`](https://github.com/softistx/alxia/commit/3f05a2710576165eab1cbfb358801df92e077a76)]:
  - @alxia/tenancy@0.7.0

## 0.2.1

### Patch Changes

- [#655](https://github.com/softistx/alxia/pull/655) [`2f76be4`](https://github.com/softistx/alxia/commit/2f76be4ee2de3f2d1863fc03d1dddd55b58aa597) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer accepts every release from 0.14 to 0.18 (softistx/alxia#449): `^0.14.0 || ^0.15.0 || ^0.16.0 || ^0.17.0 || ^0.18.0`, where it was `^0.14.0` alone. The development dependency moves to 0.18.0. Nothing changes in `@alxia/events` itself.

## 0.2.0

### Minor Changes

- [#563](https://github.com/softistx/alxia/pull/563) [`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer @softistx/mongo, @softistx/redis, @softistx/telemetry and @softistx/di (renamed from @nxgt/*, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/mongo` ^0.27.0 (tenancy, events), `@softistx/redis` ^0.14.0 (events, redis), `@softistx/telemetry` ^0.3.0 (telemetry) and `@softistx/di` ^0.3.0 (di) in place of the `@nxgt/*` packages, with a token that reads the private `@softistx` scope on GitHub Packages. Two copies of mongo (`@nxgt/mongo` beside `@softistx/mongo`) broke typechecks and `instanceof ConflictError`.

### Patch Changes

- Updated dependencies [[`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165)]:
  - @alxia/tenancy@0.6.0

## 0.1.8

### Patch Changes

- Updated dependencies [[`be04003`](https://github.com/softistx/alxia/commit/be04003a59bcbe7b905ab9679680470202aaee92)]:
  - @alxia/tenancy@0.5.0

## 0.1.7

### Patch Changes

- Updated dependencies [[`c70dbb7`](https://github.com/softistx/alxia/commit/c70dbb7707f0e719508fb6b91c564ea092a05b92)]:
  - @alxia/tenancy@0.4.0

## 0.1.6

### Patch Changes

- Updated dependencies [[`cadf265`](https://github.com/softistx/alxia/commit/cadf265eeadae9e082e87d39b3194aa4dc3d3d6d)]:
  - @alxia/tenancy@0.3.0

## 0.1.5

### Patch Changes

- Updated dependencies [[`4f0a013`](https://github.com/softistx/alxia/commit/4f0a0133b72cd178430ec565afbb19f5a358ffdc)]:
  - @alxia/modules@0.4.0
  - @alxia/tenancy@0.2.1

## 0.1.4

### Patch Changes

- Updated dependencies [[`56cf046`](https://github.com/softistx/alxia/commit/56cf04645663634e0f4cf389ffd5e3dea157b9aa)]:
  - @alxia/tenancy@0.2.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`fd54a4b`](https://github.com/softistx/alxia/commit/fd54a4b24d9955d802dda9a2b48c9cf3bf4f55e8)]:
  - @alxia/modules@0.3.0
  - @alxia/tenancy@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [[`d646184`](https://github.com/softistx/alxia/commit/d646184f3f8276d34febba9427dc97973c5da1ad)]:
  - @alxia/modules@0.2.0
  - @alxia/tenancy@0.1.2

## 0.1.1

### Patch Changes

- [#474](https://github.com/softistx/alxia/pull/474) [`10c041d`](https://github.com/softistx/alxia/commit/10c041d68a4d1ba4ec55d1244149a56c951489f6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@nxgt/mongo` 0.25 (`^0.25.1` peer range).
- Updated dependencies [[`10c041d`](https://github.com/softistx/alxia/commit/10c041d68a4d1ba4ec55d1244149a56c951489f6)]:
  - @alxia/tenancy@0.1.1

## 0.1.0

### Minor Changes

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New package: an event bus on `@nxgt/mongo` and `@nxgt/redis` with a transactional outbox. `events.emit` writes an enveloped event into the tenant's `_outbox` in the transaction of the change; a leader-locked relay enqueues one `events.<module>` job per (event, subscriber) with the job id `<eventId>:<module>:<type>`; each subscriber applies the event once through a unique `_inbox` row committed with its effects. `eventsModule` owns the two collections and their TTLs, `drain` runs the subscribers in process for runs without Redis, `deadLetters` lists exhausted jobs, and `createEvents` checks `emits` and subscribers at boot. Emit, relay and `drain` run unchanged on the `perOrganization` and `single` tenancy stores.

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `EventsError` codes are namespaced `events.` (`events.undeclared-type`, `events.missing-queue`, ...). `events.duplicate-emit` is gone: an event type two modules emit is `@alxia/modules`' `ModuleGraphError` (`modules.duplicate-declaration`). README API table completed. `EventsQueueOptions.backoff` is now typed `Duration` (`"5s"`, `"1m"`, ...) instead of `string`.

### Patch Changes

- Updated dependencies [[`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177), [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177), [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177), [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177)]:
  - @alxia/modules@0.1.0
  - @alxia/tenancy@0.1.0
