---
name: use-alxia
description: >-
  Build an HTTP API on @softistx/alxia and its sibling packages: pick the package
  by need (validation and OpenAPI spec first, GraphQL, React Router, CORS,
  secure headers, compression, rate limiting, caching, JWT and OpenID Connect access tokens,
  janus sessions, i18n, telemetry, media, proxy, DI, modules, tenancy, events,
  platform operators),
  install the right peers, and respect the contract (a typed context, order is
  meaning, the spec is the source, one copy of @softistx/alxia). This is the index:
  the packages ship the detail. Use when an app depends on any @softistx/alxia*
  package; when it adds a route, a middleware, a plugin, a guard, a WebSocket or
  an SSE stream; when it starts an app with `bunx @softistx/alxia-create`; or when an
  error mentions alxia.
---

# Skill: Use the alxia packages

Coming from `@alxia/*`? The packages moved to `@softistx/alxia*`: follow
https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md
first (names, first versions, codemod).

This skill is the index: which package, which peers, which invariants. The
detail lives in what each package ships, and **the installed copy is the one
that matches the app's version**. Read it there, never from memory.

```
node_modules/@softistx/alxia-<pkg>/README.md                  API section: read before writing code
node_modules/@softistx/alxia-<pkg>/docs/README.md             every guide, and when to read it
node_modules/@softistx/alxia-<pkg>/docs/guide.md              the guide (a guide/ folder in the larger packages)
node_modules/@softistx/alxia-<pkg>/docs/troubleshooting.md    every error, by the message you see
node_modules/@softistx/alxia-<pkg>/docs/roadmap.md            what is next, what is not planned
node_modules/@softistx/alxia/docs/upgrading.md           what each core release changes, with before and after
```

In a monorepo the packages may sit in a parent's `node_modules`: look up the
tree. `references/packages.md` (generated) lists every package with its entry
points, peers and the exact docs pages it ships. The tarball carries no
`CHANGELOG.md`: version history is the `alxia-upgrade-assistant` agent's job.

## 1. Choose the package by need

Start with `@softistx/alxia`; every other package peers it.

| Need | Package |
| --- | --- |
| Routes, middlewares, validation with any Standard Schema, replies, groups, plugins, cookies, SSE, WebSockets, health, graceful shutdown | `@softistx/alxia` |
| A User-Agent as words, a device kind, in a browser bundle (no Node module) | `@softistx/alxia/device` (`describeDevice`, `deviceKind`, `parseDevice`) |
| A new app (`bunx @softistx/alxia-create`, templates `minimal`, `api`, `graphql`, `react-router`) | `@softistx/alxia-create` |
| OpenAPI spec first: routes bound to the operations of a written document, checked against it | `@softistx/alxia-openapi` |
| Zod 4 coercions for query and path | `@softistx/alxia-zod` |
| Environment variables, validated and typed, secrets redacted | `@softistx/alxia-env` |
| GraphQL on graxia (subscriptions, GraphiQL) | `@softistx/alxia-graphql` |
| A React Router framework app served by the API | `@softistx/alxia-react-router` (an external OIDC issuer: `/oidc`, see `docs/guide/oidc.md#less-glue`; `RouterLink` prefetches on intent: `prefetch="none"` and `isPrefetch` for a `GET` that acts, `docs/guide/link.md`) |
| CORS | `@softistx/alxia-cors` |
| Secure headers (HSTS, CSP, ...) | `@softistx/alxia-secure-headers` |
| Response compression | `@softistx/alxia-compress` |
| Rate limiting | `@softistx/alxia-rate-limit` (shared store: `@softistx/alxia-redis`) |
| HTTP response caching | `@softistx/alxia-cache` (Redis: `@softistx/alxia-redis`) |
| Redis in the context: idempotent routes, caches, locks | `@softistx/alxia-redis` |
| JWT, JWKS of an identity provider, a typed bearer guard (an extra scheme, such as DPoP, plugs in with `bearer({ extension })`) | `@softistx/alxia-jwt` |
| Access tokens issued by an OpenID Connect identity provider, multi-tenant issuers, DPoP-bound tokens (replay store: `@softistx/alxia-redis`), Clavix user webhooks and the machine users client | `@softistx/alxia-clavix` |
| Payments through Payix: payment intents, refunds, signed webhook verification (WebCrypto only; machine token from `@softistx/alxia-clavix/machine`) | `@softistx/alxia-payix` |
| Public demo-request and contact forms: zod validation, honeypot, proof-of-work captcha, per-address rate limit, mail to the operator and an acknowledgment, nothing stored | `@softistx/alxia-inquiry` |
| Platform operators of a multi-tenant app, above its tenants: owner/admin/viewer roles, invitations, last-owner protection, append-only platform log of identifiers (list filters and a count), tenant suspension, first-operator command (MongoDB replica set, or PostgreSQL from `@softistx/alxia-operators/sql`) | `@softistx/alxia-operators` |
| Identities and sessions on `@softistx/janus` | `@softistx/alxia-janus` |
| Permissions, roles and guards | `@softistx/alxia-access` |
| The request's language, translations | `@softistx/alxia-language`, `@softistx/alxia-i18n` |
| Messages in a database: error codes, catalogue version, migration seeds | `@softistx/alxia-i18n` (`defineCodes`, `resolveCatalogue`, `upsertTexts`, `removeTexts` / `restoreTexts`, `assertCoverage`) |
| Request logging | `@softistx/alxia-logger` |
| Traces and logs | `@softistx/alxia-telemetry` |
| The request's context anywhere (AsyncLocalStorage) | `@softistx/alxia-context-storage` |
| Dependency injection, a scope per request | `@softistx/alxia-di` |
| Files and pictures through the API | `@softistx/alxia-media` |
| A reverse proxy | `@softistx/alxia-proxy` |
| Module manifests and boundaries | `@softistx/alxia-modules` |
| Multi-tenancy on MongoDB | `@softistx/alxia-tenancy` |
| Events: outbox, relay, inbox | `@softistx/alxia-events` |
| Referential integrity and hard delete | `@softistx/alxia-records` |

The peers each package adds, with their versions, are in
`references/packages.md` and in each README. The packages need `typescript`
6 or 7. Every `@softistx/*` peer (janus, mongo, redis, image, i18n, di, telemetry, s3…)
is public on npmjs: `@softistx/*` and `@softistx/alxia*` install from npm with no scope entry and no token.

## 2. The wiring path

1. Read `node_modules/@softistx/alxia/README.md` (sections "Getting started" and
   "API"), then `docs/guide/getting-started.md` and the guide page of each
   area the app needs. A new app starts from `bunx @softistx/alxia-create`.
2. Add the packages one at a time, each from its README and guide, as
   `use(...)` middlewares or `plugin(...)`, and run the app's typecheck after
   each: a middleware that reads what the context does not give is a compile
   error naming the key.
3. Spec-first apps: write the OpenAPI document, generate the operations,
   bind the routes, and check them with `@softistx/alxia-openapi`'s `matchesSpec`.
4. Run the specs of what changed, with the tools of the app's own
   `package.json`.

## 3. The contract an app respects

Each rule is stated once, in the docs the package ships.

- **Order is meaning.** A `use`, a `derive` and a `decorate` apply to the
  routes declared after them, at runtime and in the types. `node_modules/@softistx/alxia/docs/guide/middleware.md`.
- **The types are the product.** A mistake a type can catch is a compile
  error; do not silence it with a cast, read the message in
  `node_modules/@softistx/alxia/docs/troubleshooting.md`.
- **The spec is the contract.** The OpenAPI document is written, never
  generated from the app. `node_modules/@softistx/alxia-openapi/README.md`.
- **A handler returns a reply, never a raw `Response`.** `node_modules/@softistx/alxia/docs/guide/replies.md`.
- **Errors are rejections through `next()`.** `node_modules/@softistx/alxia/docs/guide/errors.md`.
- **A package factory is called.** `use(cors)` fails at declaration; write `use(cors())`.
- **One copy of `@softistx/alxia`.** Every package peers it; two copies break
  the marks (`Symbol.for`) that `use`, `validate` and `responds` check.

## 4. When the docs and the code disagree

The installed README and `docs/troubleshooting.md` win over this skill.
Search `troubleshooting.md` of the package for the exact message first. A
bug, a missing feature or a wrong doc in an alxia package is an issue on the
`softistx/alxia` repository, never a workaround built on parsing an error
message.
