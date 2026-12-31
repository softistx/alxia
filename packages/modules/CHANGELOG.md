# @softistx/alxia-modules

> Released as `@alxia/modules` up to 0.5.0; `@softistx/alxia-modules` from 0.6.0.

## 0.6.2

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.6.1

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.

## 0.6.0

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

## 0.5.0

### Minor Changes

- [#910](https://github.com/softistx/alxia/pull/910) [`2cc502f`](https://github.com/softistx/alxia/commit/2cc502f4dce8bfec9c5596af118bcb4a35f69334) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Type `resolvers` through a new `resolvers` slot on `Register`, and add `resolversOf(modules)`. A host registers its resolver map type once (for example graxia's `Resolvers<Ctx>`), and `resolversOf(modules)` returns it as an array that `createSchema()({ typeDefs, resolvers })` accepts with no cast, while `@alxia/modules` stays free of a `@graxia/core` dependency. Unregistered, `resolvers` keeps its open `Readonly<Record<string, unknown>>` type.

## 0.4.0

### Minor Changes

- [#497](https://github.com/softistx/alxia/pull/497) [`4f0a013`](https://github.com/softistx/alxia/commit/4f0a0133b72cd178430ec565afbb19f5a358ffdc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the `modules.job-without-queue` code to `ModuleGraphErrorCode` and `assertJobQueues(jobs, hasQueue)`, which throws it, naming each module and its jobs, when the host has no queue for a module that declares jobs.

## 0.3.1

### Patch Changes

- [#495](https://github.com/softistx/alxia/pull/495) [`dad70c7`](https://github.com/softistx/alxia/commit/dad70c70da362ca8cdbd5ba06eeefa370182d1d1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `jobsOf` throws a `ModuleGraphError` (`modules.duplicate-declaration`) when two modules produce the same qualified job name, such as `a.b` with job `c` and `a` with job `b.c`, instead of returning both under one name. `resolveModules` runs the check too, so the list fails at boot.

## 0.3.0

### Minor Changes

- [#491](https://github.com/softistx/alxia/pull/491) [`fd54a4b`](https://github.com/softistx/alxia/commit/fd54a4b24d9955d802dda9a2b48c9cf3bf4f55e8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `assertBoundaries` takes a config object as its second argument: `roots` (each folder with its own `surface`), `layers` (an ordered list in which a lower layer may not import a higher one) and `aliases` (`{ '@/': 'src/' }`, followed like relative imports). Each violation names the rule it breaks, `layer "src/kernel" may not import layer "src/modules"` for a layer. The glob form is unchanged. `boundaryViolations` accepts the same options with absolute paths; `BoundaryConfig`, `BoundaryRoot` and `BoundaryCheck` are exported.

## 0.2.0

### Minor Changes

- [#489](https://github.com/softistx/alxia/pull/489) [`d646184`](https://github.com/softistx/alxia/commit/d646184f3f8276d34febba9427dc97973c5da1ad) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Typed manifest slots: a host registers `migration`, `collection`, `scope` and `duration` once on `Register`, and `migrationsOf`, `coreMigrationsOf`, `collectionsOf`, `coreCollectionsOf` and `jobsOf` return those types (a job's `run` scope and `backoff.base` too). Unregistered slots stay `unknown`, `never` and `string`. Adds the `SlotOf` and `JobScope` types.

## 0.1.0

### Minor Changes

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ModuleGraphError` gains a namespaced `code` (`modules.duplicate-module`, `modules.unknown-dependency`, `modules.dependency-cycle`, `modules.duplicate-declaration`). `permissionsOf` now throws for a permission two modules declare instead of de-duplicating it, the new `emitsOf` does the same for an emitted event type, and `resolveModules` runs both checks.

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New package: `defineModule`, a module manifest (collections, GraphQL, permissions and default grants, texts, migrations, jobs, events, api), `resolveModules` ordering and checking a registry, readers (`typeDefsOf`, `permissionsOf`, `migrationsOf`, `jobsOf`, `textsOf`, ...), `ModuleMongo` typing collection access to what a module owns or depends on through the `Register` hook, and `assertBoundaries`, a test helper holding the boundaries between modules.
