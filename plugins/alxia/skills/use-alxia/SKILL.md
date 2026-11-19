---
name: use-alxia
description: >-
  Build an HTTP API on @alxia/core and its sibling packages: pick the package
  by need (validation and OpenAPI spec first, GraphQL, React Router, CORS,
  secure headers, compression, rate limiting, caching, JWT and Clavix tokens,
  janus sessions, i18n, telemetry, media, proxy, DI, modules, tenancy, events),
  install the right peers, and respect the contract (a typed context, order is
  meaning, the spec is the source, one copy of @alxia/core). This is the index:
  the packages ship the detail. Use when an app depends on any @alxia/*
  package; when it adds a route, a middleware, a plugin, a guard, a WebSocket or
  an SSE stream; when it starts an app with `bun create @alxia`; or when an
  error mentions alxia.
---

# Skill: Use the alxia packages

This skill is the index: which package, which peers, which invariants. The
detail lives in what each package ships, and **the installed copy is the one
that matches the app's version**. Read it there, never from memory.

```
node_modules/@alxia/<pkg>/README.md                  API section: read before writing code
node_modules/@alxia/<pkg>/docs/README.md             every guide, and when to read it
node_modules/@alxia/<pkg>/docs/guide.md              the guide (a guide/ folder in the larger packages)
node_modules/@alxia/<pkg>/docs/troubleshooting.md    every error, by the message you see
node_modules/@alxia/<pkg>/docs/roadmap.md            what is next, what is not planned
node_modules/@alxia/core/docs/upgrading.md           what each core release changes, with before and after
```

In a monorepo the packages may sit in a parent's `node_modules`: look up the
tree. `references/packages.md` (generated) lists every package with its entry
points, peers and the exact docs pages it ships. The tarball carries no
`CHANGELOG.md`: version history is the `alxia-upgrade-assistant` agent's job.

## 1. Choose the package by need

Start with `@alxia/core`; every other package peers it.

| Need | Package |
| --- | --- |
| Routes, middlewares, validation with any Standard Schema, replies, groups, plugins, cookies, SSE, WebSockets, health, graceful shutdown | `@alxia/core` |
| A User-Agent as words, a device kind, in a browser bundle (no Node module) | `@alxia/core/device` (`describeDevice`, `deviceKind`, `parseDevice`) |
| A new app (`bun create @alxia`, templates `minimal`, `api`, `graphql`, `react-router`) | `@alxia/create` |
| OpenAPI spec first: routes bound to the operations of a written document, checked against it | `@alxia/openapi` |
| Zod 4 coercions for query and path | `@alxia/zod` |
| Environment variables, validated and typed, secrets redacted | `@alxia/env` |
| GraphQL with Yoga (subscriptions, GraphiQL) | `@alxia/graphql` |
| A React Router framework app served by the API | `@alxia/react-router` |
| CORS | `@alxia/cors` |
| Secure headers (HSTS, CSP, ...) | `@alxia/secure-headers` |
| Response compression | `@alxia/compress` |
| Rate limiting | `@alxia/rate-limit` (shared store: `@alxia/redis`) |
| HTTP response caching | `@alxia/cache` (Redis: `@alxia/redis`) |
| Redis in the context: idempotent routes, caches, locks | `@alxia/redis` |
| JWT, JWKS of an identity provider, a typed bearer guard | `@alxia/jwt` |
| Access tokens issued by Clavix, multi-tenant issuers | `@alxia/clavix` |
| Identities and sessions on `@softistx/janus` | `@alxia/janus` |
| Permissions, roles and guards | `@alxia/access` |
| The request's language, translations | `@alxia/language`, `@alxia/i18n` |
| Messages in a database: error codes, catalogue version, migration seeds | `@alxia/i18n` (`defineCodes`, `resolveCatalogue`, `upsertTexts`, `removeTexts` / `restoreTexts`, `assertCoverage`) |
| Request logging | `@alxia/logger` |
| Traces and logs | `@alxia/telemetry` |
| The request's context anywhere (AsyncLocalStorage) | `@alxia/context-storage` |
| Dependency injection, a scope per request | `@alxia/di` |
| Files and pictures through the API | `@alxia/media` |
| A reverse proxy | `@alxia/proxy` |
| Module manifests and boundaries | `@alxia/modules` |
| Multi-tenancy on MongoDB | `@alxia/tenancy` |
| Events: outbox, relay, inbox | `@alxia/events` |
| Referential integrity and hard delete | `@alxia/records` |

The peers each package adds, with their versions, are in
`references/packages.md` and in each README. The packages need `typescript`
6 or 7. Every `@softistx/*` peer (janus, mongo, redis, image, i18n, di, telemetry, s3…)
is private on `https://npm.softistx.com/`: the app's `bunfig.toml` points the
`@softistx` scope at it with its read token (`$NPM_REGISTRY_TOKEN`); `@alxia/*` installs from npm with no token. A consumer gets the read token by asking the softistx org admins for an npm.softistx.com read token.

## 2. The wiring path

1. Read `node_modules/@alxia/core/README.md` (sections "Getting started" and
   "API"), then `docs/guide/getting-started.md` and the guide page of each
   area the app needs. A new app starts from `bun create @alxia`.
2. Add the packages one at a time, each from its README and guide, as
   `use(...)` middlewares or `plugin(...)`, and run the app's typecheck after
   each: a middleware that reads what the context does not give is a compile
   error naming the key.
3. Spec-first apps: write the OpenAPI document, generate the operations,
   bind the routes, and check them with `@alxia/openapi`'s `matchesSpec`.
4. Run the specs of what changed, with the tools of the app's own
   `package.json`.

## 3. The contract an app respects

Each rule is stated once, in the docs the package ships.

- **Order is meaning.** A `use`, a `derive` and a `decorate` apply to the
  routes declared after them, at runtime and in the types. `node_modules/@alxia/core/docs/guide/middleware.md`.
- **The types are the product.** A mistake a type can catch is a compile
  error; do not silence it with a cast, read the message in
  `node_modules/@alxia/core/docs/troubleshooting.md`.
- **The spec is the contract.** The OpenAPI document is written, never
  generated from the app. `node_modules/@alxia/openapi/README.md`.
- **A handler returns a reply, never a raw `Response`.** `node_modules/@alxia/core/docs/guide/replies.md`.
- **Errors are rejections through `next()`.** `node_modules/@alxia/core/docs/guide/errors.md`.
- **A package factory is called.** `use(cors)` fails at declaration; write `use(cors())`.
- **One copy of `@alxia/core`.** Every package peers it; two copies break
  the marks (`Symbol.for`) that `use`, `validate` and `responds` check.

## 4. When the docs and the code disagree

The installed README and `docs/troubleshooting.md` win over this skill.
Search `troubleshooting.md` of the package for the exact message first. A
bug, a missing feature or a wrong doc in an alxia package is an issue on the
`softistx/alxia` repository, never a workaround built on parsing an error
message.
