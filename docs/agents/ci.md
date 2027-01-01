# CI

## CI

`.github/workflows/ci.yml` runs ONE job on every pull request (owner's rule
of 2026-11-05, "CI stays light": the single runner queued five jobs of about
12 minutes each, and `ci` timed out inside "Run tests"):

- **CI**, the required one: Biome, build (every package, about 6 s),
  typecheck, tests, `check:docs` and the changeset check, on the lockfile's
  toolchain — the first alternative of each peer range (`typescript: ^6.0.3
  || ^7.0.0` installs 6), except the `@nxgt/*` peers, whose devDependencies
  are bumped to npm `latest`, the top of the range, when `nxgt:outdated`
  reports them behind. Typecheck and tests take `--since=origin/<base>`:
  `scripts/workspace.ts` runs only the packages `git diff --name-only
  <ref>...HEAD` touches and every package that needs one of them, transitively
  (`affected`, spec'd in `workspace.spec.ts`; the `examples/` depend on the
  packages by name, so they follow). A changed file outside `packages/` and
  `examples/` that is not docs, a changeset or a note (`bun.lock`, the root
  `package.json`, `tsconfig*`, `biome.json`, `build.ts`, `bunfig.toml`,
  `.github/`, `scripts/`) runs every package. Bun's install cache
  (`~/.bun/install/cache`, keyed on `bun.lock`) is restored by the `setup`
  action. Locally `bun run typecheck` and `bun run test` still run everything.

`.github/workflows/nightly.yml` runs the rest every night on `develop`
(`schedule`, 07:23 UTC) and on `workflow_dispatch`, never on a pull request:

- **Artifacts**: `bun run verify:artifacts` (about 50 s: it packs every
  package and installs it as a consumer). It also runs before each publish.
  It is also the job that **saves Bun's install cache on `develop`**: with CI
  on pull requests only, a pull request restores caches from its own branch
  and from `develop` alone, so without this every run installs cold (5 min of
  Setup measured on a CI runner). After a merge that changes `bun.lock`, dispatch
  Nightly on `develop` to warm it before the next night.
- **Newest peers**: `scripts/newest-peers.ts` pins each peer to the last
  alternative of its range, then the same build, typecheck, tests and
  `verify:artifacts`. Widening a range is all it takes for this to test it.
- **Floor peers**: `scripts/floor-peers.ts` pins each `@nxgt/*` peer to its
  floor, the lowest published version its range admits, in either form
  (`||` alternatives or `>=a <b`), in every package that installs it, then
  the same build, typecheck, tests and `verify:artifacts`. The lock and the
  weekly `nxgt-versions` check hold the top of those ranges. The `@softistx/graxia*`
  peers (`@softistx/graxia` `^0.16.0 || ^0.17.0`, `@softistx/graxia-graphiql` `^0.4.0`) are floored the
  same way, in one list of scopes (`@nxgt/`, `@softistx/graxia`) with no per-package
  case. Informational like its siblings; never commit what it writes.
- **Newest majors**: `scripts/newest-majors.ts` pins each widened peer to
  npm's `latest`, without `bun.lock`, then build, typecheck and
  `verify:artifacts`, no tests. It tries a new major before any range
  accepts it, and warns when no range accepts it yet: the signal to widen,
  after which Newest peers runs the specs on it.

- **Templates**: `bun run verify:templates` (`scripts/verify-templates.ts`)
  packs every package, serves the tarballs from a registry on localhost
  that passes every other request to npm's (`scripts/templates/registry.ts`),
  and runs `bunx @softistx/alxia-create` against it, with an empty Bun cache, for each
  template (`scripts/templates/checks.ts`): the project installs this
  checkout's packages, then its `typecheck` and `build` run (the `minimal`,
  `api` and `graphql` templates' `verify` in place of `typecheck`:
  `generate --check` for the last two, `check:ci`, `typecheck`, `test`), and
  its `bun run start` answers (`GET /` 200, `POST /todos` 201, then `/health`,
  `/docs` and `/docs/openapi.json` 200 under `API_KEY` and `API_DOCS=true`,
  `POST /graphql` `{ __typename }` 200 then `/health` 200, `GET /` 200 and one `/assets/*.js` it names 200). It also runs
  `bunx @softistx/alxia-create --help`, and checks `@softistx/alxia-create`'s tarball holds
  each template's files, `gitignore` and `_bunfig.toml` included. Then it
  builds each project's `Dockerfile` and expects the same answer from the
  container (`scripts/templates/docker.ts`, which logs the image's size):
  `bun.lock` is pointed at the
  registry as `host.docker.internal`, mapped by `--add-host` on Linux. With
  no Docker daemon it skips that step locally and fails on CI (`CI` set). It
  needs the network: every non-alxia dependency comes from npm, at the
  newest versions `@softistx/alxia-create` resolves. A few minutes measured
  locally, most of it the four image builds; kept out of `bun run test`.

- **Cloudflare ranges**: `bun scripts/check-cloudflare-ranges.ts` compares
  `cloudflareRanges` with cloudflare.com/ips-v4 and /ips-v6 and installs
  nothing. Red means update the constant and its date
  (`packages/core/src/request/cloudflare-ranges.ts`); exit 2 is a failed fetch,
  not drift.

The other four nightly jobs install versions `bun.lock` does not hold (Newest
majors and Templates drop it), so an upstream release can turn them red with no
change here, and they only restore Bun's cache (`save-cache: false` on the
`setup` action), never save it. They are informational: read them, never make
them required, and a pull request that widens a peer range runs
`bun scripts/newest-peers.ts` locally (or dispatches Nightly on its branch).
`newest-peers.ts`, `floor-peers.ts` and `newest-majors.ts`
rewrite manifests in place; never commit what they write.

`.github/workflows/nxgt-versions.yml` runs one more, every Monday and on
`workflow_dispatch`, not on pull requests:

- **nxgt versions**: `bun run nxgt:outdated`
  (`scripts/check-nxgt-versions.ts`, spec'd beside it) lists each `@nxgt/*` and
  `@softistx/*` devDependency of `packages/*` (the workspace's own
  `@softistx/alxia*` excluded) whose locked version is behind npm's
  `latest`, and whether its peer range admits that release (`^0.3.1` does
  not admit `0.4.0`: the bump widens it). Exit 0 when all are current, 1
  when something is behind, 2 when the registry did not answer, which is
  never read as "current". Something behind opens the issue *@nxgt/\*
  devDependencies behind npm latest*, or updates the one open, and fails the
  run; a later run with nothing behind closes it. The job's `permissions`
  are `contents: read` and `issues: write`, nothing more. The bump is a pull
  request like any other: the devDependency, the peer range when it must
  widen, `bun.lock`, and a changeset, since it is a change under
  `packages/`. Not Dependabot, though its Bun updater reads this
  `lockfileVersion` 1 lock: it would bump the devDependency alone, where a
  `^0.x` peer must widen with it and a changeset must come along, and it
  stops reading the lock the day it is rewritten as version 2, as
  nxgt-data's already is.
