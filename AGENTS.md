# AGENTS.md

Instructions for any coding agent working in `alxia`.

This file holds what every task needs. The rest is in `docs/agents/`, one file
per topic (table at the end): read the file a row names before the work it
covers.

## What this repository is

A type-safe HTTP framework for Bun, published as `@softistx/alxia*`:

- `packages/core` is `@softistx/alxia`, the framework; every other
  `packages/<name>` is `@softistx/alxia-<name>`: a plugin, middleware, store or
  adapter, and `create`, the project scaffolder. What each one holds:
  `docs/agents/packages.md`, one table row per package (some rows are long:
  search for the one you need).
- `examples/`: private applications, typechecked and tested with the packages.
- `plugins/alxia/`: the app-facing Claude Code plugin.
- `docs/`: `start.md`, `recipes/`, `design/`, and `agents/` for this file's topics.
- `scripts/`: repository scripts, TypeScript run by Bun.

Its skeleton is `softistx/nxgt-http`'s: the Bun workspace, the root
`build.ts`, Biome, changesets, `scripts/publish.ts` and `verify:artifacts`.
A check added there is a check to port here.

## Principles

The full argument of each is in `docs/agents/principles.md`.

- No package has a dependency: what one needs at runtime is a peer.
- The core knows no validator: it reads `~standard`; Zod lives in
  `@softistx/alxia-zod`.
- A store is a contract with two answers: memory, and Redis in
  `@softistx/alxia-redis`.
- A feature that can live outside the core is a package: a middleware for
  `use`, or a plugin.
- The types are the product: a mistake a type can catch is a compile error,
  with a `@ts-expect-error` in a spec.
- The spec is the contract: OpenAPI spec first.
- Order is meaning, at runtime and in the types alike.
- One route model: routes, sockets and operations take the same middlewares.
- Dev helps cost nothing outside dev.
- `Register` names the base that builds the context, never a key or the app.
- What leaves the server is the schema's output.
- An integration with something the nxgt suite does is an adapter over its
  package.

## Layering

Every package builds on `core` or stands alone; there are no cycles. A sibling
is used by `workspace:^`, as a peer and a devDependency, and imported by its
published name. The graph and each subpath's allowed imports:
`docs/agents/layering.md`.

## Commands

```sh
bun install
bunx biome ci            # `./node_modules/.bin/biome check --write` fixes
bun run build            # first: `exports` points at dist/
bun run typecheck        # tsc, scripts, packages and examples
bun run test             # or one package's `bun run test`
bun run lint             # biome lint and the floating-promise rule
bun run check:docs       # links, anchors and the docs' code
bun run plugins:index    # after a package or a page of its docs/ changed
bun run verify:artifacts # packs and installs as a consumer does
```

## Traps

- `tsc` is the type checker here (`bun run typecheck`): the root `check` script
  is Biome, and `bun check` runs it.
- A build that exits 0 is not evidence the artifact loads:
  `bun run verify:artifacts` is.
- `@softistx/alxia-redis` specs need Redis (`$REDIS_URL` or `redis-server` on
  `$PATH`), `@softistx/alxia-operators` specs need PostgreSQL (`$SQL_TEST_URL`):
  they fail without it.
- Never dispose of a shared DI `Container` in a plain `onStop`.
- Code kept twice is changed in every copy: `docs/agents/duplication.md`.
- Imports carry no extension.

## Releasing

- Changesets, independent versions. A change under `packages/` needs one.
- Publishing is `publish.yml`, from a tag, to public npmjs; `release.yml` only
  opens the Version PR.
- A PR that changes a package's public surface (an API, an export, a peer, an
  error) updates its docs and `plugins/alxia/` in the same PR.

## You touch X, read Y

| You touch | Read in `docs/agents/` |
| --- | --- |
| a package's purpose or behaviour, a new package | `packages.md` |
| `examples/` | `examples.md` |
| the core's API, types, middlewares, routing order, dev mode or `Register` | `principles.md` |
| a dependency between packages, a peer, a subpath's imports | `layering.md` |
| an adapter over an nxgt package, `alxia-di`'s lifecycle, specs needing Redis or PostgreSQL | `adapters-and-specs.md` |
| code that exists in two packages or repositories, a `create` template or its pinned versions | `duplication.md` |
| `build.ts`, declarations, `alxia.entrypoints`, a bin, `verify:artifacts` | `build-and-artifacts.md` |
| `.github/`, the nightly jobs, a peer widening, `nxgt:outdated` | `ci.md` |
| a tsconfig, the type checker, a floating promise | `typescript.md` |
| a changeset, `scripts/publish.ts`, a release, a new package's first publish | `releasing.md` |
| `plugins/alxia/`, or a public surface the plugin describes | `plugin.md` |
| Biome, a commit or PR title, a Dockerfile, a package manager command | `conventions.md` |
| a README, a `docs/` page, a recipe, a `check:docs` failure | `documentation.md` |
