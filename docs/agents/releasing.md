# Releasing

## Releasing

Changesets, independent versions. A change under `packages/` needs one.
`scripts/publish.ts` publishes a package after every sibling it names in
any dependency field, devDependencies included: `@softistx/alxia-create` writes the
versions of its devDependencies into the projects it makes, which `bun
publish` turns from `workspace:^` into `^<version>`, so those must be on
the registry first. They are fixed when it is published: a release of
`@softistx/alxia` alone leaves new projects on the previous range, so a minor
of `core`, `openapi` or `react-router` that new projects should get comes
with a patch changeset for `@softistx/alxia-create`. `publish.ts` skips a version
the registry already has, so a name taken over from a retired package
starts above that package's last version: `@alxia/openapi`, formerly
`@alxia/openapi-routes`, was set to 0.3.0, the retired package's last, and
its first release under the name is the minor after it, 0.4.0. `npm
deprecate` of the retired `@alxia/client` waits for the owner, and names the
retired range alone; the moved `@alxia/*` names, and the retired `@alxia/openapi-routes` (one hop to
`@softistx/alxia-openapi`), are deprecated by the publish run. npm can take minutes to serve a
version just published while `@softistx/alxia-create` is already visible: it then
writes the newest release of the same minor, whose `^` range still takes
the new one.
Merging to `develop` opens a "Version packages" PR; merging it publishes
nothing (see "Publishing" below). @softistx/* is public on npmjs, like `@softistx/alxia*`: `bun install` needs no token (an optional `NPM_SOFTISTX_READ_TOKEN` in `bunfig.toml` is ignored when unset), and publishing reads `NPM_TOKEN`. Floor,
newest checks are scoped to `@nxgt/*` and skip it (the janus floor is its lock's version); `nxgt:outdated` tracks `@softistx/*` too. Registry configuration lives in
`bunfig.toml`, never in `.npmrc`; publishing reads `$NPM_TOKEN`. Every
package is MIT-licensed and public on npm, with its own copy of `LICENSE`.

### Publishing

Publishing runs in CI only, in `.github/workflows/publish.yml` (a `v*` or
`<pkg>@<ver>` tag, a published GitHub release, or `workflow_dispatch`), with
the org secret `NPM_TOKEN` and no `environment: npm`. `release.yml` only opens
the Version PR. A release: merge the Version PR, then from an up-to-date
`develop` run `bunx changeset tag && git push --follow-tags` with your own
credentials (a tag pushed by `GITHUB_TOKEN` triggers nothing). GitHub fires
no push event when more than 3 tags are pushed at once, and a release makes
one tag per package: if no `Publish` run starts, run
`gh workflow run publish.yml --ref develop`. Then check each
version on npm. `scripts/publish.ts` skips versions already there, so a re-run
is safe. Never publish locally: the global rules forbid it too, and no npm token is
kept on the laptop.

After the publish, the same run deprecates the old `@alxia/*` names
(`scripts/deprecate-moved.ts`, `moved to <new name>`): idempotent, never
before the new name is live (it polls npm for up to 5 minutes), never a
`@softistx/*` name, and a failure there only warns. The `MOVED` list holds
the 29 pairs plus the retired `@alxia/openapi-routes`; a package added later is not on it, since it never had an old
name. The guide for consumers is `packages/core/docs/guide/migrating-from-alxia-scope.md`.
