# @alxia/modules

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
