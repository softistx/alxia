# @softistx/alxia-access

> Released as `@alxia/access` up to 0.2.4; `@softistx/alxia-access` from 0.3.0.

## 0.3.2

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia-modules@0.6.2

## 0.3.1

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia-modules@0.6.1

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

## 0.2.4

### Patch Changes

- Updated dependencies [[`2cc502f`](https://github.com/softistx/alxia/commit/2cc502f4dce8bfec9c5596af118bcb4a35f69334)]:
  - @alxia/modules@0.5.0

## 0.2.3

### Patch Changes

- Updated dependencies [[`4f0a013`](https://github.com/softistx/alxia/commit/4f0a0133b72cd178430ec565afbb19f5a358ffdc)]:
  - @alxia/modules@0.4.0

## 0.2.2

### Patch Changes

- Updated dependencies [[`fd54a4b`](https://github.com/softistx/alxia/commit/fd54a4b24d9955d802dda9a2b48c9cf3bf4f55e8)]:
  - @alxia/modules@0.3.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`d646184`](https://github.com/softistx/alxia/commit/d646184f3f8276d34febba9427dc97973c5da1ad)]:
  - @alxia/modules@0.2.0

## 0.2.0

### Minor Changes

- [#479](https://github.com/softistx/alxia/pull/479) [`a8b4780`](https://github.com/softistx/alxia/commit/a8b4780f253524fb688a8e4ebb8a0551a9eb82bf) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Let a host declare actions beyond `read` and `manage`: `createAccess` takes `actions: ['receive']`, so a module can declare `orders:receive`. The `Permission` type is now `<area>:<action>`, `isPermission` takes the extra actions, and an undeclared action is still an `access.invalid-permission` boot error.

## 0.1.0

### Minor Changes

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New package: the `<area>:read|manage` permission, `createAccess` building the role catalogue from the module registry (the host supplies its roles, the modules' `defaultGrants` are merged, an unknown, badly spelled or duplicate permission and a grant to an unknown role are boot errors), the guards `requirePermission`, `requireAnyPermission`, `requireMember`, `requireViewer`, `requireSelf` and `can` over a tenant scope, `permissionsReadWrite`, `membersReadPermissionWrites` and `scopeOf` for a module's two guards, and `refusalMapper` and `withRefusals` to map refusals to the host's error codes.

- [#472](https://github.com/softistx/alxia/pull/472) [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `AccessCatalogueError` gains a namespaced `code` (`access.invalid-permission`, `access.unknown-role`, `access.undeclared-grant`); a permission two modules declare is now `@alxia/modules`' `ModuleGraphError`. README API table and Documentation section. The refusal codes `auth.errors.*` are unchanged, and the README gives the reason.

### Patch Changes

- Updated dependencies [[`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177), [`ba9d091`](https://github.com/softistx/alxia/commit/ba9d0919deb727e867bbfa1a673e02d5bb1c1177)]:
  - @alxia/modules@0.1.0
