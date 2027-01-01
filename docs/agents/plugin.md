# The plugin for apps

## The plugin for apps

`plugins/alxia/` serves the applications that *use* the packages, not the work
on this repository. It holds the skill `use-alxia` (the index: which package
for which need, the peers, the contract), its generated
`references/packages.md`, and the agent `alxia-upgrade-assistant` (upgrades an
app from the CHANGELOG and `@softistx/alxia`'s upgrading guide). An app installs it
from the softistx/plugins catalogue, which lists it through
`{"source":"git-subdir","url":"softistx/alxia","path":"plugins/alxia"}`. The
plugin has no `version`: it follows the commits. The repository is not a
marketplace, and `plugins/` is not a package folder.

**The rule: a PR that changes a package's public surface (an API, an export, a
peer, an error) updates its docs and this plugin in the same PR.**

- The skill points at the docs the packages ship (`node_modules/@softistx/alxia-<pkg>/README.md`,
  `docs/...`) and never copies them. After a change to a package or to a page
  of its `docs/`, run `bun run plugins:index`, which regenerates
  `references/packages.md` (`scripts/plugin-index.ts`); `bun test ./scripts/`
  runs `scripts/plugin-manifests.spec.ts`, which fails when it is stale.
- A new package, subpath or peer is a row of the skill's table; a breaking
  change is an entry of the package's CHANGELOG and, for core, of
  `docs/upgrading.md`, where the upgrade agent finds it.
- A guide whose frontmatter says `index: false` stays out of the index.
- The plugin carries no `version` in `plugin.json`.
