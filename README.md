# alxia

alxia is a type-safe HTTP framework for Bun, spec first, and GraphQL is just
as welcome. The OpenAPI document is the contract: the routes are bound to the
operations generated from it, a test fails when one is missing, and the server's
types check each handler, what its middlewares add, its replies against what
it declares, and its path. A GraphQL API is schema first in the same way, its
resolvers typed from the schema and reading the same typed context, behind
the same middlewares. Modular to the bone: the core has **no dependency**, and
everything else (Zod, OpenAPI, GraphQL, CORS, JWT, Redis) is a package you add,
or don't.

```sh
bunx @softistx/alxia-create my-app
```

It asks for a template (`--template` names it) and writes the project,
installs it, and prints `cd my-app` and `bun dev`:

- `minimal`, the default: one route, one dependency, a test and a Dockerfile
- `api`: OpenAPI spec first, the operations generated from `openapi.yaml`,
  a typed test client
- `graphql`: GraphQL schema first, typed resolvers, subscriptions, GraphiQL
- `react-router`: React Router's official template, served by alxia

(`npx @softistx/alxia-create` works too.) A route, validated, with its replies declared:

```ts
// file: server.ts
import { alxia, responds, validate } from '@softistx/alxia';
import { zq } from '@softistx/alxia-zod';
import { z } from 'zod';

const User = z.object({ id: z.number(), name: z.string() });

export const app = alxia().get(
	'/users/:id',
	validate({ params: z.object({ id: zq.int() }) }), // params.id: number
	responds({ 200: User, 404: z.object({ error: z.literal('not_found') }) }), // a reply is one of these
	({ params, reply }) => (params.id === 1 ? reply(200, { id: 1, name: 'Ada' }) : reply(404, { error: 'not_found' })),
);

app.listen(3000); // in a test, in process: await app.request('/users/1')
```

## Where to go

- **[Start in 5 minutes](docs/start.md)**: a project, a route, a middleware,
  `validate`, `defineEnv`, a test, `bun run dev`, `bun run build`, Docker.
- **[The recipes](docs/recipes/README.md)**: one page per task, each with a
  complete example that runs: [authentication](docs/recipes/authentication.md),
  [a spec-first CRUD](docs/recipes/spec-first-crud.md),
  [a GraphQL API](docs/recipes/graphql-api.md),
  [file uploads](docs/recipes/file-uploads.md),
  [SSE and WebSockets](docs/recipes/sse-and-websockets.md),
  [testing](docs/recipes/testing.md),
  [errors](docs/recipes/errors.md),
  [health and shutdown](docs/recipes/health-and-shutdown.md),
  [caching and rate limiting](docs/recipes/caching-and-rate-limiting.md),
  [dependency injection](docs/recipes/dependency-injection.md),
  [deploying](docs/recipes/deploying.md).
- **[The packages](#packages)**: each has a README, and a `docs/` with its
  guide, troubleshooting and roadmap. [`@softistx/alxia`'s](packages/core/docs/README.md)
  is the place to read how a route, a middleware and a reply work.

## Packages

The packages moved from the `@alxia` scope to `@softistx` (`@alxia/core` is now `@softistx/alxia`, `@alxia/<name>` is `@softistx/alxia-<name>`): see the [migration guide](packages/core/docs/guide/migrating-from-alxia-scope.md).

| Package | |
| --- | --- |
| [`@softistx/alxia`](packages/core) | routes on `Bun.serve`, validated with any Standard Schema; replies typed by status; middlewares, groups and plugins; cookies, server-sent events and WebSockets, typed; static files and Bun's HTML bundles |
| [`@softistx/alxia-zod`](packages/zod) | Zod 4: query and path coercions (`zq.int()`, `zq.array()`…) |
| [`@softistx/alxia-graphql`](packages/graphql) | GraphQL on graxia and its plugins: behind the app's middlewares, resolvers reading its typed context, subscriptions over SSE, GraphiQL or Apollo Sandbox |
| [`@softistx/alxia-react-router`](packages/react-router) | a React Router app served by alxia, under Bun: server rendering behind the app's middlewares, loaders reading its typed context, `/api` routes beside the pages; one Vite plugin, no server file needed, for the dev server and a runnable build |
| [`@softistx/alxia-openapi`](packages/openapi) | OpenAPI spec first: the routes bound to the operations `@softistx/openapi-codegen` generates from the document, and a test that every operation has its route (`matchesSpec`, and with `strict: true` no other). Named `@alxia/openapi-routes` until 0.4 |
| [`@softistx/alxia-cors`](packages/cors) | CORS: a middleware that answers preflights before routing and adds its headers to every response |
| [`@softistx/alxia-secure-headers`](packages/secure-headers) | HSTS, CSP, nosniff and the rest |
| [`@softistx/alxia-rate-limit`](packages/rate-limit) | a rate limit: a 429 past it, with its headers; pluggable stores |
| [`@softistx/alxia-cache`](packages/cache) | HTTP response caching: TTL, stale-while-revalidate, one load per miss, tags, ETags; in memory or Redis |
| [`@softistx/alxia-proxy`](packages/proxy) | a reverse proxy to a fixed upstream, behind the app's middlewares: a path or a prefix forwarded, streamed both ways, WebSockets relayed, a 502 or 504 in the app's error format |
| [`@softistx/alxia-language`](packages/language) | the request's language, typed: query, cookie, path, `Accept-Language` |
| [`@softistx/alxia-compress`](packages/compress) | zstd, Brotli, gzip, deflate: negotiated and streamed |
| [`@softistx/alxia-jwt`](packages/jwt) | JWTs on Web Crypto, and a typed bearer guard |
| [`@softistx/alxia-clavix`](packages/clavix) | Verify the access tokens an OpenID Connect identity provider issues: a multi-tenant issuer allow-list, the principal and `requireScope` |
| [`@softistx/alxia-payix`](packages/payix) | A typed client of the Payix payments API and a verifier of its signed webhooks |
| [`@softistx/alxia-inquiry`](packages/inquiry) | Public demo-request and contact forms: validation, honeypot, proof-of-work captcha, rate limit, mail to the operator and an acknowledgment, nothing stored |
| [`@softistx/alxia-operators`](packages/operators) | The platform operators of a multi-tenant application: roles, invitations, an append-only platform log, tenant suspension and a first-operator command, on MongoDB or PostgreSQL |
| [`@softistx/alxia-logger`](packages/logger) | a request id, structured logs, `Server-Timing` |
| [`@softistx/alxia-env`](packages/env) | environment variables, validated and typed at startup |
| [`@softistx/alxia-records`](packages/records) | referential integrity and hard delete: a registry of what points at what, and a one-transaction purge that refuses while a referrer holds the record, over ports for the database and the audit log |
| [`@softistx/alxia-modules`](packages/modules) | an application's modules: a manifest each, a registry resolved in dependency order, collection access typed per module, and a boundary test |
| [`@softistx/alxia-tenancy`](packages/tenancy) | tenancy on `@softistx/mongo`: one contract, a database per organisation next to a core database or a single database, a request's scope from a header, provisioning and a loop over every tenant |
| [`@softistx/alxia-events`](packages/events) | an event bus with a transactional outbox: events written in the transaction of the change, relayed to queues under a leader lock, applied once through an inbox, with `drain` for runs without Redis |
| [`@softistx/alxia-access`](packages/access) | permissions, roles and guards: a role catalogue built from the modules' permissions and default grants, request guards over a tenant scope, and a hook mapping refusals to the host's error codes |
| [`@softistx/alxia-context-storage`](packages/context-storage) | the request's context anywhere it runs, typed by the app: `hono/context-storage` for alxia |
| [`@softistx/alxia-di`](packages/di) | dependency injection on `@softistx/di`: typed Tokens, a lazy Scope per request disposed when it ends, values exposed by name to the routes that read them |
| [`@softistx/alxia-create`](packages/create) | `bunx @softistx/alxia-create`: a new app from a template (`minimal`, `api`, `graphql` or `react-router`), its dependencies at the newest versions alxia accepts |

Adapters to the [nxgt](https://github.com/softistx) suite:

| Package | |
| --- | --- |
| [`@softistx/alxia-telemetry`](packages/telemetry) | traces and logs on `@softistx/telemetry`: a server span per request, named for its route |
| [`@softistx/alxia-media`](packages/media) | media through the API: kinds with their authorization, types, size limit and throttle, and routes that stream a private bucket's files with Range, ETag and 304; keys, never URLs |
| [`@softistx/alxia-redis`](packages/redis) | on `@softistx/redis`: shared rate-limit and response-cache stores, idempotent routes, typed caches and locks |
| [`@softistx/alxia-i18n`](packages/i18n) | translations on `@softistx/i18n`: `t()` in the request's language, typed keys, ICU |
| [`@softistx/alxia-janus`](packages/janus) | identities, sessions and permissions on `@softistx/janus`: the user typed, the cookie renewed, refusals typed |

Not one package declares a dependency: what one needs at runtime — `zod`,
`@softistx/graxia`, `@nxgt/*`, `@softistx/alxia` — is a peer, the app's own copy.

## Examples

- [`examples/react-router`](examples/react-router): React Router's official
  template served by alxia: three lines to set up, then an optional
  `app/server.ts` with a session, an `/api`, secure headers and a streamed
  page. Run `bun run dev` in its folder after `bun install` and
  `bun run build` at the repository root.

## Development

Bun 1.4.2 or later.

```sh
bun install
bun run build        # first, in dependency order: packages resolve each other through dist/
bun run typecheck
bun run test         # @softistx/alxia-redis needs REDIS_URL, or redis-server on PATH
bun run verify:artifacts
bun run check:docs   # no broken link or anchor, and every snippet of the recipes type-checks
./node_modules/.bin/biome check --write
```

The repository skeleton — the workspace, `build.ts`, Biome, changesets, the
release workflow and `verify:artifacts` — comes from
[softistx/nxgt-http](https://github.com/softistx/nxgt-http).
