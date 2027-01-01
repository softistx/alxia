# Conventions

## Conventions

- Biome, with tabs and single quotes. `./node_modules/.bin/biome check --write`
  before committing; `bunx biome ci` must pass. The templates under
  `packages/create/templates/` are in their projects' style, spaces and
  double quotes, from their own `_biome.json`, which
  `packages/create/templates/biome.json` extends. Biome stays on 2.5 (owner,
  2026-10-22: 2.6 also formats Markdown and YAML, the CHANGELOGs included):
  the root pins `~2.5`, so a lockfile refresh never pulls 2.6 in.
- Commit messages and PR titles: Conventional Commits, `type(scope)!:
  lowercase description`, as the owner's global rules have it (since
  2026-10-22). The scope is the package (`janus`, `create`) or the area
  (`scripts`, `ci`, `release`); `test` is specs and fixtures alone, no change
  a consumer sees.
- Dockerfiles build, and the final image holds the build output, not
  `node_modules`: a build stage runs `bun run build`, and the last stage
  copies its output alone, on `oven/bun:1.5.0-alpine` (the build stages stay
  on `oven/bun:1.5.0`). `create/src/copy.spec.ts` checks every template's.
- Bun is the package manager in every command, doc, template, Dockerfile
  and script: `bun install`, `bun run`, `bunx`, `oven/bun`,
  unless an exception is stated. The one documented exception: `npx
  @softistx/alxia-create` also works, and is shown after `bunx @softistx/alxia-create`.
- Imports carry no extension. Specs live next to the code they test, files
  are organised in folders by role.
