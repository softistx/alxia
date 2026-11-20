---
'@softistx/alxia': minor
'@softistx/alxia-access': minor
'@softistx/alxia-cache': minor
'@softistx/alxia-clavix': minor
'@softistx/alxia-compress': minor
'@softistx/alxia-context-storage': minor
'@softistx/alxia-cors': minor
'@softistx/alxia-create': minor
'@softistx/alxia-di': minor
'@softistx/alxia-env': minor
'@softistx/alxia-events': minor
'@softistx/alxia-graphql': minor
'@softistx/alxia-i18n': minor
'@softistx/alxia-janus': minor
'@softistx/alxia-jwt': minor
'@softistx/alxia-language': minor
'@softistx/alxia-logger': minor
'@softistx/alxia-media': minor
'@softistx/alxia-modules': minor
'@softistx/alxia-openapi': minor
'@softistx/alxia-proxy': minor
'@softistx/alxia-rate-limit': minor
'@softistx/alxia-react-router': minor
'@softistx/alxia-records': minor
'@softistx/alxia-redis': minor
'@softistx/alxia-secure-headers': minor
'@softistx/alxia-telemetry': minor
'@softistx/alxia-tenancy': minor
'@softistx/alxia-zod': minor
---
The packages move to the `@softistx` scope. Nothing else changes: same code, same API, same versions line.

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
