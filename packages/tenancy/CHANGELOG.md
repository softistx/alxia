# @softistx/alxia-tenancy

> Released as `@alxia/tenancy` up to 0.7.4; `@softistx/alxia-tenancy` from 0.8.0.

## 0.8.3

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia-modules@0.6.2

## 0.8.2

### Patch Changes

- [#1184](https://github.com/softistx/alxia/pull/1184) [`1b236f2`](https://github.com/softistx/alxia/commit/1b236f255df5f4fbdecb5c1e121c7ae7383f6475) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `mongodb` peer accepts driver 8: `>=7.7.0 <9`. Driver 8 needs `@softistx/mongo` 0.36.0 or later, and Node 22.24 or later where the app runs on Node.

## 0.8.1

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia-modules@0.6.1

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
  - @softistx/alxia-modules@0.6.0

## 0.7.4

### Patch Changes

- Updated dependencies [[`2cc502f`](https://github.com/softistx/alxia/commit/2cc502f4dce8bfec9c5596af118bcb4a35f69334)]:
  - @alxia/modules@0.5.0

## 0.7.3

### Patch Changes

- [#849](https://github.com/softistx/alxia/pull/849) [`ee67635`](https://github.com/softistx/alxia/commit/ee67635114685536129cd3b2900fb1ba3a89f30c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Widen the `@softistx/mongo` peer to `>=0.27.0 <1` ([#847](https://github.com/softistx/alxia/issues/847)); the development dependency is 0.30.1.

## 0.7.2

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx` peers are read from npm.softistx.com: the install instructions of the README and docs name the new registry and its `NPM_REGISTRY_TOKEN`.

## 0.7.1

### Patch Changes

- [#838](https://github.com/softistx/alxia/pull/838) [`06c913b`](https://github.com/softistx/alxia/commit/06c913b7ad4f8940d5a3ddfc3d2615bff286421b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix the 0.7.0 reordering of explicit migration lists
  
  0.7.0 sorted the explicit `migrations` / `coreMigrations` by id together with the modules' lists, which made the runner refuse a deployed list passed in an order that is not id order. Only the module-declared lists are sorted by id now; the explicit lists run after them in the order given, as in 0.6. Fixes [#837](https://github.com/softistx/alxia/issues/837).

## 0.7.0

### Minor Changes

- [#835](https://github.com/softistx/alxia/pull/835) [`3f05a27`](https://github.com/softistx/alxia/commit/3f05a2710576165eab1cbfb358801df92e077a76) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `store.migrate()` sorts the migration lists by id and adds `store.migrateTenants(mode)`
  
  The tenant and core migration lists are now sorted by id (by string order, `<`) across the registry's modules and the explicit `migrations` / `coreMigrations`, which are merged into the module lists instead of run after them. A pending migration of one module that sorts before an applied one of another is no longer refused by the runner. Behaviour change: an explicit migration whose id sorts before a module's now runs before it.
  
  `migrateTenants(mode)` runs only the tenant databases (never the core): `apply` syncs each tenant (indexes) then migrates it, safe to re-run, and it returns one `{ tenant, database, ok, outcome | error }` per tenant, so a failing tenant does not stop the others. Fixes [#826](https://github.com/softistx/alxia/issues/826).

## 0.6.0

### Minor Changes

- [#563](https://github.com/softistx/alxia/pull/563) [`d3080d5`](https://github.com/softistx/alxia/commit/d3080d55859c9eb66005ff0fd846049a50d32165) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer @softistx/mongo, @softistx/redis, @softistx/telemetry and @softistx/di (renamed from @nxgt/*, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/mongo` ^0.27.0 (tenancy, events), `@softistx/redis` ^0.14.0 (events, redis), `@softistx/telemetry` ^0.3.0 (telemetry) and `@softistx/di` ^0.3.0 (di) in place of the `@nxgt/*` packages, with a token that reads the private `@softistx` scope on GitHub Packages. Two copies of mongo (`@nxgt/mongo` beside `@softistx/mongo`) broke typechecks and `instanceof ConflictError`.

## 0.5.0

### Minor Changes

- [#503](https://github.com/softistx/alxia/pull/503) [`be04003`](https://github.com/softistx/alxia/commit/be04003a59bcbe7b905ab9679680470202aaee92) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `membershipOf(source)` builds a `Membership` for a spec from a plain function (sync or async) or a map from tenant id to answer, and reads `undefined` as "not a member". The `Membership` type is unchanged.

## 0.4.0

### Minor Changes

- [#501](https://github.com/softistx/alxia/pull/501) [`c70dbb7`](https://github.com/softistx/alxia/commit/c70dbb7707f0e719508fb6b91c564ea092a05b92) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `perOrganization` stores gain `activate(id, actor)`, which marks a tenant that `prepare` left in `provisioning` as `active` through the registry the store holds, so the retry of a failed `provision` is `prepare(id)` then `activate(id, actor)` with no registry calls. An already `active` tenant is returned as it is; an unknown or `archived` tenant is a `TenancyError` `tenancy.errors.unknown-organization` (404).
  
  `activate` is on `PerOrganizationStore` only: the `TenantStore` contract is unchanged, so custom implementations need nothing.

## 0.3.0

### Minor Changes

- [#499](https://github.com/softistx/alxia/pull/499) [`cadf265`](https://github.com/softistx/alxia/commit/cadf265eeadae9e082e87d39b3194aa4dc3d3d6d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `eachTenant(fn, { onError: 'collect' })` visits every tenant and resolves with one `{ tenant, ok: true, value } | { tenant, ok: false, error }` each, so a job sweep goes on when one tenant's database cannot be opened or `fn` throws. The default still rejects on the first failure and returns `R[]`. New types `TenantResult` and `EachTenant`.
  
  A custom `TenantStore` implementation must now provide the `EachTenant` overloads, including `'collect'`.

## 0.2.1

### Patch Changes

- Updated dependencies [[`4f0a013`](https://github.com/softistx/alxia/commit/4f0a0133b72cd178430ec565afbb19f5a358ffdc)]:
  - @alxia/modules@0.4.0

## 0.2.0

### Minor Changes

- [#493](https://github.com/softistx/alxia/pull/493) [`56cf046`](https://github.com/softistx/alxia/commit/56cf04645663634e0f4cf389ffd5e3dea157b9aa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `perOrganization` accepts `databases`, a cache made with `createTenantDatabases`: the store reuses it instead of creating its own, so an app, its workers and its tests share one set of connections. The cache belongs to the host, `store.close()` does not close it. `database`, `size` and `configure` are refused next to it (a `TypeError`).

## 0.1.3

### Patch Changes

- Updated dependencies [[`fd54a4b`](https://github.com/softistx/alxia/commit/fd54a4b24d9955d802dda9a2b48c9cf3bf4f55e8)]:
  - @alxia/modules@0.3.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`d646184`](https://github.com/softistx/alxia/commit/d646184f3f8276d34febba9427dc97973c5da1ad)]:
  - @alxia/modules@0.2.0

## 0.1.1

### Patch Changes

- [#474](https://github.com/softistx/alxia/pull/474) [`10c041d`](https://github.com/softistx/alxia/commit/10c041d68a4d1ba4ec55d1244149a56c951489f6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@nxgt/mongo` 0.25 (`^0.25.1` peer range).

## 0.1.0

### Minor Changes

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ModuleWiringError` and `UnknownMigrationError` gain a namespaced `code` (`tenancy.module-wiring`, `tenancy.unknown-migration`). `single` compares the database names to tell whether the core database is apart. The refusal codes `tenancy.errors.*` are unchanged, and the README gives the reason.

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New package: the `TenantStore` contract and two stores. `perOrganization` keeps the host's core database and one database per organisation, with the tenant named by a configurable header (id or slug), a membership port, `eachTenant({ withDeleted })`, `provision`, and `sync` and `migrate` over every database; `single` keeps one database and one fixed tenant behind the same contract. `forModule` hands a module its typed `ModuleMongo` handles from a scope, and `modules` feeds the migrations from the registry. `slotNaming` bounds the databases a test suite creates, and `lazyScope` and `viewerMemberships` keep a request's scope and memberships read once.

### Patch Changes

- Updated dependencies [[`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177), [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177)]:
  - @alxia/modules@0.1.0
