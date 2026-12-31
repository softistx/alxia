# @softistx/alxia-env

> Released as `@alxia/env` up to 0.5.1; `@softistx/alxia-env` from 0.6.0.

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

## 0.5.1

### Patch Changes

- [#888](https://github.com/softistx/alxia/pull/888) [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the GraphQL mentions follow @alxia/graphql's move onto graxia.

## 0.5.0

### Minor Changes

- [#532](https://github.com/softistx/alxia/pull/532) [`b24ea18`](https://github.com/softistx/alxia/commit/b24ea18245e0bd37105a5dfa9790c91e3200177e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the `fileOnly` option to `defineEnv`: a variable listed there is accepted only from `<NAME>_FILE`. The plain variable set is an `EnvError` issue naming it, and a required variable with no `<NAME>_FILE` is reported under the `_FILE` name ([#531](https://github.com/softistx/alxia/issues/531)).

## 0.4.0

### Minor Changes

- [#527](https://github.com/softistx/alxia/pull/527) [`e8113ab`](https://github.com/softistx/alxia/commit/e8113abd386c0a57b4b5ab59bbdd481885cc23ec) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `defineEnv` reads a variable from `<NAME>_FILE` when it is listed in the new `fromFile` option (Docker and Compose secrets). The file must not be readable by group or others, its content is trimmed and must be one value with no whitespace inside, errors name the variable and never the value, and setting both `<NAME>` and `<NAME>_FILE` is an error.

## 0.3.1

### Patch Changes

- [#258](https://github.com/softistx/alxia/pull/258) [`82fc065`](https://github.com/softistx/alxia/commit/82fc065a68d4da9d327d9594b19b67047a5f46ef) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The roadmap lists the Standard JSON Schema fallback of `envExample` as shipped in 0.3.0.

## 0.3.0

### Minor Changes

- [#256](https://github.com/softistx/alxia/pull/256) [`039dcdd`](https://github.com/softistx/alxia/commit/039dcdd65dfc373dd2eb0fdab1053475f83da4a6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `envExample` describes any schema that carries a Standard JSON Schema (`~standard.jsonSchema.input`): its type and `description` are read from it when the Zod, Valibot and ArkType readers do not fit the schema, or find no description. A form that throws is treated as absent; the output for Zod, Valibot and ArkType is unchanged.

## 0.2.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `defineEnv(shape, { secret?, source? })`: each variable checked by its own Standard Schema once, typed (a `.default()` is a required key, an `.optional()` an optional one), frozen, and thrown as one `EnvError` listing every missing or invalid variable with its name, message and expected type, never a secret's value. A `secret` prints as `***` through `toJSON`, `inspect` and `toString`. `envExample(env)` and the `alxia-env example` bin generate a `.env.example` from the schema: names, expected types, defaults and descriptions. `app.decorate({ env })` types `ctx.env`, and with `Register`, every `defineRoutes()` route. `parseEnv` is unchanged; `EnvError`'s issues gain an optional `expected`.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

## 0.1.0

### Minor Changes

- [`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce) The first release of alxia: a zero-dependency, type-safe HTTP framework for Bun, its typed client, its OpenAPI document, its Zod and GraphQL Yoga integrations, its plugins, and its adapters to the nxgt suite: telemetry, Redis and janus.
