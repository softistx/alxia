# @softistx/alxia-redis

> Released as `@alxia/redis` up to 0.7.9; `@softistx/alxia-redis` from 0.8.0.

## 0.11.1

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1
  - @softistx/alxia-cache@0.4.4
  - @softistx/alxia-rate-limit@0.7.4

## 0.11.0

### Minor Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `redisDpopReplayStore` takes `timeoutMs` (1000 by default): `claim` rejects when Redis has not answered in time, so a stalled Redis refuses the request instead of hanging it.

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer range includes 0.25.
- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0
  - @softistx/alxia-cache@0.4.3
  - @softistx/alxia-rate-limit@0.7.3

## 0.10.1

### Patch Changes

- [#1035](https://github.com/softistx/alxia/pull/1035) [`36bdaf8`](https://github.com/softistx/alxia/commit/36bdaf8da65f898fe798144d54e41a36eed3853c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `redisWebhookStatusOrderStore` keeps a deletion marker (the latest instant a `Date` holds) over any later write, so a late status event of an erased user stays stale; no API change. Docs: `RedisTarget` takes Bun's client or a handle, not an object that spreads the client.

## 0.10.0

### Minor Changes

- [#1032](https://github.com/softistx/alxia/pull/1032) [`d4c93f1`](https://github.com/softistx/alxia/commit/d4c93f1b326f904e0810ef7fcde016ffecef4531) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `redisWebhookDedupeStore` and `redisWebhookStatusOrderStore`, the shared stores of `@softistx/alxia-clavix/webhooks`: delivery de-duplication with an owned lease (claim, complete and release compare the owner's token in Lua) and the last applied `user.disabled` or `user.enabled` instant per user.

## 0.9.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1
  - @softistx/alxia-cache@0.4.2
  - @softistx/alxia-rate-limit@0.7.2

## 0.9.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0
  - @softistx/alxia-cache@0.4.1
  - @softistx/alxia-rate-limit@0.7.1

## 0.9.0

### Minor Changes

- [#991](https://github.com/softistx/alxia/pull/991) [`f9c4455`](https://github.com/softistx/alxia/commit/f9c4455edca76ac726af536158ff95ddf8ee7d57) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `redisDpopReplayStore`, the shared single-use store of DPoP proofs for `@softistx/alxia-clavix`'s `dpop` option (`SET NX PX`, structurally typed, no dependency on clavix). `name` is required: it prefixes every key (under a handle's prefix, when it has one).

## 0.8.0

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
  - @softistx/alxia-cache@0.4.0
  - @softistx/alxia-rate-limit@0.7.0

## 0.7.9

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0
  - @alxia/cache@0.3.22
  - @alxia/rate-limit@0.6.7

## 0.7.8

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0
  - @alxia/cache@0.3.21
  - @alxia/rate-limit@0.6.6

## 0.7.7

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer also accepts 0.19 to 0.24; the development dependency is 0.24.0. Nothing in `@alxia/redis` changes, and the `@softistx` scope is read from npm.softistx.com.

## 0.7.6

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0
  - @alxia/cache@0.3.20
  - @alxia/rate-limit@0.6.5

## 0.7.5

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0
  - @alxia/cache@0.3.19
  - @alxia/rate-limit@0.6.4

## 0.7.4

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0
  - @alxia/cache@0.3.18
  - @alxia/rate-limit@0.6.3

## 0.7.3

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0
  - @alxia/cache@0.3.17
  - @alxia/rate-limit@0.6.2

## 0.7.2

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0
  - @alxia/cache@0.3.16
  - @alxia/rate-limit@0.6.1

## 0.7.1

### Patch Changes

- [#655](https://github.com/softistx/alxia/pull/655) [`2f76be4`](https://github.com/softistx/alxia/commit/2f76be4ee2de3f2d1863fc03d1dddd55b58aa597) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx/redis` peer accepts every release from 0.14 to 0.18 (softistx/alxia#449): `^0.14.0 || ^0.15.0 || ^0.16.0 || ^0.17.0 || ^0.18.0`, where it was `^0.14.0` alone and excluded the 0.17 and 0.18 releases. The development dependency moves to 0.18.0. Nothing changes in `@alxia/redis` itself. With `@softistx/redis` 0.15 and later, a client handed in unconnected connects in the background, so the app starts while Redis is down.
- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0), [`0053e74`](https://github.com/softistx/alxia/commit/0053e74be861db52fd407e7c10747935f60bdfae)]:
  - @alxia/core@0.20.0
  - @alxia/rate-limit@0.6.0
  - @alxia/cache@0.3.15

## 0.7.0

### Minor Changes

- [#563](https://github.com/softistx/alxia/pull/563) [`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer @softistx/mongo, @softistx/redis, @softistx/telemetry and @softistx/di (renamed from @nxgt/*, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/mongo` ^0.27.0 (tenancy, events), `@softistx/redis` ^0.14.0 (events, redis), `@softistx/telemetry` ^0.3.0 (telemetry) and `@softistx/di` ^0.3.0 (di) in place of the `@nxgt/*` packages, with a token that reads the private `@softistx` scope on GitHub Packages. Two copies of mongo (`@nxgt/mongo` beside `@softistx/mongo`) broke typechecks and `instanceof ConflictError`.

## 0.6.2

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0
  - @alxia/cache@0.3.14
  - @alxia/rate-limit@0.5.5

## 0.6.1

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0
  - @alxia/cache@0.3.13
  - @alxia/rate-limit@0.5.4

## 0.6.0

### Minor Changes

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@nxgt/redis` peer range is now `^0.9.0` (was `^0.7.0 || ^0.8.0 || ^0.9.0`). The workspace's floor-peers check needs every package to agree on the lowest `@nxgt/redis` it builds against, and `@alxia/events` needs 0.9.0, the first release with the queue. An app on `@nxgt/redis` 0.7 or 0.8 bumps it to 0.9.

## 0.5.13

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0
  - @alxia/cache@0.3.12
  - @alxia/rate-limit@0.5.3

## 0.5.12

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0
  - @alxia/cache@0.3.11
  - @alxia/rate-limit@0.5.2

## 0.5.11

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421), [`8a80879`](https://github.com/softistx/alxia/commit/8a80879d2dfb84ab56b0f0b9edca822d512f8a3c)]:
  - @alxia/core@0.15.0
  - @alxia/rate-limit@0.5.0
  - @alxia/cache@0.3.10

## 0.5.10

### Patch Changes

- [#246](https://github.com/softistx/alxia/pull/246) [`72551a6`](https://github.com/softistx/alxia/commit/72551a66561f4d06fb1f2760fa1cf474a3b64088) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@nxgt/redis` 0.8 and 0.9 are accepted: the peer is `^0.7.0 || ^0.8.0 || ^0.9.0`. Both only add (0.8 its `/testing` entry and per-call deadlines, 0.9 the queue), and every spec passes on 0.7.0 and on 0.9.2.

## 0.5.9

### Patch Changes

- [#217](https://github.com/softistx/alxia/pull/217) [`a1e46b9`](https://github.com/softistx/alxia/commit/a1e46b9fcac15a69a60693af8ab7c52297cd60af) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `redis(handle)` closes the handle when the last fork serving it stops, not when the first does. Forks of one app share the plugin's `onStop`, so stopping one fork, or a fork that never listened, closed the client under a sibling still serving; it now counts the servers `onStart` is given and closes once none remains. A `stop()` before `listen` closes the handle only while no app serves it, so one app behaves as before. Needs `@alxia/core` 0.14, whose `onStop` is given the server that stopped.
- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0
  - @alxia/cache@0.3.9
  - @alxia/rate-limit@0.4.11

## 0.5.8

### Patch Changes

- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0
  - @alxia/cache@0.3.8
  - @alxia/rate-limit@0.4.10

## 0.5.7

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0
  - @alxia/cache@0.3.7
  - @alxia/rate-limit@0.4.9

## 0.5.6

### Patch Changes

- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0
  - @alxia/cache@0.3.6
  - @alxia/rate-limit@0.4.8

## 0.5.5

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b), [`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915)]:
  - @alxia/core@0.10.0
  - @alxia/rate-limit@0.4.6
  - @alxia/cache@0.3.5

## 0.5.4

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0
  - @alxia/cache@0.3.4
  - @alxia/rate-limit@0.4.5

## 0.5.3

### Patch Changes

- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0
  - @alxia/cache@0.3.3
  - @alxia/rate-limit@0.4.4

## 0.5.2

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0
  - @alxia/cache@0.3.2
  - @alxia/rate-limit@0.4.3

## 0.5.1

### Patch Changes

- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab), [`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0
  - @alxia/rate-limit@0.4.2
  - @alxia/cache@0.3.1

## 0.5.0

### Minor Changes

- [#158](https://github.com/softistx/alxia/pull/158) [`990ab0b`](https://github.com/softistx/alxia/commit/990ab0ba8fc72d392250d48a1079938320fae3fe) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `redisStore(handle.limits.api)` alone carries the rate: it reads `limit` and `per` from the bound limit's `definition` (`@nxgt/redis` 0.7), so `rateLimit({ store: redisStore(handle.limits.api) })` needs no numbers and returns a `PolicyStore`. A limit bound by hand with `bindRateLimit` does the same. The two-argument form, `redisStore(bound, api)`, still works and is deprecated: it now compares `limit` and `per` rather than the name, and throws on a mismatch (a definition of another name and the same rate is accepted). `idempotency(handle.idempotency.orders)` names itself from the definition in its warning. The peer is `@nxgt/redis` `^0.7.0`: the single-argument form has no rate to read from an older bound limit.

### Patch Changes

- Updated dependencies [[`990ab0b`](https://github.com/softistx/alxia/commit/990ab0ba8fc72d392250d48a1079938320fae3fe)]:
  - @alxia/rate-limit@0.4.1

## 0.4.0

### Minor Changes

- [#153](https://github.com/softistx/alxia/pull/153) [`87c9d67`](https://github.com/softistx/alxia/commit/87c9d6716ef3fe40f15f5965fd3442492abcc972) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A rate limit that reads its policy from the store. `redisStore(handle.limits.api, api)`, given the definition beside the wired limit, declares the definition's `limit` and `per` as its `policy`, so `rateLimit({ store })` needs no `limit` nor `windowMs` and its `RateLimit-*` headers come from the definition; numbers that differ throw at declaration. A definition of another name than the wired limit's is a `TypeError`. (`@nxgt/redis` 0.6 does not expose a bound limit's rate, hence the definition as an argument.) `redisStore(handle.limits.api)` alone is unchanged. Requires `@alxia/rate-limit` 0.4.

### Patch Changes

- Updated dependencies [[`87c9d67`](https://github.com/softistx/alxia/commit/87c9d6716ef3fe40f15f5965fd3442492abcc972)]:
  - @alxia/rate-limit@0.4.0

## 0.3.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An `@nxgt/redis` handle everywhere. `redis(handle)` takes what `openRedis(defineRedis({ uri, prefix, caches }))` gives: `caches` typed from its scopes, a `lock` and every key under its `prefix`, and the handle closed once in core's `onStop`, after the drain (`{ close: false }` to close it yourself). `redisStore`, `redisCacheStore` and `idempotency` accept the handle where they accept a client and put its prefix in front of their keys, so every key of the deployment shares one prefix. `redisCheck(handle, { timeout? })` is a readiness check for `health({ checks })`, its `timeout` in milliseconds named as `health({ timeout })`'s. The bare `RedisClient` forms are unchanged.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/redis` is now on `@nxgt/redis` alone: the rate limits and the idempotency that `@nxgt/redis-guard` held moved into `@nxgt/redis` 0.5, and `@nxgt/redis-guard` (deprecated) is no longer a peer. **Upgrade:** raise `@nxgt/redis` to `^0.5.0` and remove `@nxgt/redis-guard` from your dependencies (`bun remove @nxgt/redis-guard`; `bun add @nxgt/redis@^0.5.0`). Nothing in `@alxia/redis`'s own API changes. If you import `@nxgt/redis-guard` yourself, import the same names from `@nxgt/redis`; a hand-built `IdempotencyDefinition` now needs its `lease`, which `defineIdempotency` fills with 10 000.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: the middleware's exported type is a plain `(ctx, next)` function, without `MiddlewareMark`, and `app.plugin(x())`, deprecated in 0.4, is gone: give the middleware to `use(...)`. The docs show the single form, and an error is answered by a `try`/`catch` middleware where they showed `onError`.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A rate limit and an idempotency defined once, in `defineRedis`. On `@nxgt/redis` 0.6, `defineRedis` takes `limits` and `idempotency` and the handle exposes `handle.limits.api` and `handle.idempotency.orders`; `redisStore(handle.limits.api)` and `idempotency(handle.idempotency.orders, { required: true })` take that wired entry, so the name, rate, `ttl` and `lease` live in the definition and its types flow through, and the keys are those `@nxgt/redis` writes, `<prefix>:<name>:<key>`, shared with every other consumer of the handle. The idempotency's `schema` is the new `idempotencyResult`. The by-name forms, `redisStore(handle, { name })` and `idempotency(handle, { name })`, are unchanged. Moving a rate limit from the by-name store to the wired one restarts its counts (the layouts differ); an idempotency keeps its keys. The peer range of `@nxgt/redis` is `^0.5.0 || ^0.6.0`: nothing here needs more than 0.5's types, and 0.5 code still works.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core`'s dev comfort: `idempotency` is marked with `markFactory`, and `redis` as making a plugin, so either given uncalled throws where it is declared, naming itself, rather than answering each request 500; the middleware `idempotency` makes is a named function, which the dev route table shows.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/cache@0.3.0
  - @alxia/core@0.5.0
  - @alxia/rate-limit@0.3.0

## 0.2.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The plugins that installed request hooks are middlewares, under the same factory names: `app.use(logger())`, `app.use(telemetry(…))`, `app.use(compress())`, `app.use(cors())`, `app.use(secureHeaders(…))`, `app.use(rateLimit(…))`, `app.use(cache(…))`, `app.use(idempotency(client, …))`, `app.use(contextStorage())`, `app.use(language(…))`, `app.use(createI18n(…))`, `app.use(bearer(…))`, and janus's `session()`, `permission()` and `janusErrors()`. `app.plugin(x())` keeps working, deprecated. Given to `use` first, the observers — logger, telemetry, secure-headers, cors, compress — see every response, a 404, an `onError` reply and a 500 included; cors answers a preflight to any path. A guard on the app (`bearer`, a required `session`, `rateLimit`) runs on a request no route matches too, before its 404. `janusErrors()` is a try/catch around what follows it: give it to `use` before `session()`. `idempotency` and `cache` let a request no route matches through, never kept. New types: `LoggerContext`, `TelemetryContext`, `SecureHeaders`, `RateLimit`, `CacheMiddleware`, `Bearer`, `JanusErrors`, `SessionMiddleware`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New type `IdempotencyMiddleware`, what `idempotency()` returns.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The examples are written in `@alxia/core`'s middleware model: a route's body or query is validated by `validate({ … })` and its replies by `responds({ … })`, among its middlewares, in place of a schema before the handler.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs no longer use `@alxia/client`, which is retired: alxia is OpenAPI spec first, and a typed client is generated from the API's OpenAPI document. The examples call the app with `app.request()`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `idempotency` no longer shares one key space between every client when it cannot tell them apart: a request with no `ctx.ip` and no `scope` (or a `scope` that returns `undefined`) now runs unguarded, nothing stored or replayed, and the middleware warns once, saying how to give it a scope. It used to scope such keys to `anyone`, so one client could be replayed another's response.
- Updated dependencies [[`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd)]:
  - @alxia/cache@0.2.0
  - @alxia/core@0.4.0
  - @alxia/rate-limit@0.2.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`56ffcb9`](https://github.com/softistx/alxia/commit/56ffcb93a5155568ec002ab6fee332369bac3f30), [`a01ebed`](https://github.com/softistx/alxia/commit/a01ebed5745c5f863193f54bea8172abf51df85b), [`c9d43b7`](https://github.com/softistx/alxia/commit/c9d43b78f5ea9137e9ba56621e7ad89095621cff), [`f9a0ae7`](https://github.com/softistx/alxia/commit/f9a0ae7de698a63a94bb4aa4dfc2af33303827f2), [`8beb606`](https://github.com/softistx/alxia/commit/8beb606f81aa02bbdd068a674fa13385c4e52183)]:
  - @alxia/core@0.3.0
  - @alxia/cache@0.1.2
  - @alxia/rate-limit@0.1.2

## 0.1.2

### Patch Changes

- [#96](https://github.com/softistx/alxia/pull/96) [`a79f0ec`](https://github.com/softistx/alxia/commit/a79f0ec652fe44170eee52d20022f00c85f1dec9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `AnyCache`, the constraint of `redis()`'s `caches`, is exported: a function generic over the caches it hands to `redis()` names it instead of rebuilding `CacheDefinition<any, z.ZodType>`.
- Updated dependencies [[`69c815c`](https://github.com/softistx/alxia/commit/69c815c17ed26067b39ca5c731c48396f4da6377)]:
  - @alxia/core@0.2.2

## 0.1.1

### Patch Changes

- Updated dependencies [[`d0eaf4a`](https://github.com/softistx/alxia/commit/d0eaf4a21354ae86f5ec6959cb06e796e750d086), [`26ea5c1`](https://github.com/softistx/alxia/commit/26ea5c1e985ac7fcb819b10fc4d847f7b55f9709), [`eab8ca4`](https://github.com/softistx/alxia/commit/eab8ca4eff8ab407abe3801d15e4f5c6df23a735)]:
  - @alxia/core@0.2.0
  - @alxia/cache@0.1.1
  - @alxia/rate-limit@0.1.1

## 0.1.0

### Minor Changes

- [`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce) The first release of alxia: a zero-dependency, type-safe HTTP framework for Bun, its typed client, its OpenAPI document, its Zod and GraphQL Yoga integrations, its plugins, and its adapters to the nxgt suite: telemetry, Redis and janus.

### Patch Changes

- Updated dependencies [[`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce)]:
  - @alxia/core@0.1.0
  - @alxia/rate-limit@0.1.0
  - @alxia/cache@0.1.0
