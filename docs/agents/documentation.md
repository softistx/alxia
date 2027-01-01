# Documentation

- A package's `README.md` is its npm page: by section, a copy-paste example
  each, and an **API** table of every export.
- A package's `docs/`, where it has one, is the long version, listed in
  `files` so it ships: `README.md` (an index of the pages), a guide
  (`guide/<area>.md` for a large package, a single `guide.md` for a small
  one), `troubleshooting.md` (one entry per error, headed by its exact
  message, or by its symptom for a trap that prints none) and `roadmap.md`.
  The README ends with a **Documentation** section linking them by full
  GitHub URL on `develop`, since npm does not resolve relative links.
- The repository's own `docs/` is for what no one package owns, and does not
  ship: `start.md` ("Start in 5 minutes"), `recipes/` (one task per page: the
  problem, one complete runnable example, links to the reference) and
  `design/`. A recipe is a task across packages; what one package does
  belongs in that package's `docs/`, which ships. A package's README links a
  recipe by its full GitHub URL on `develop`, as it links its own docs.
  `bun run check:docs` (CI runs it after the build) fails on a broken
  relative link or anchor in any Markdown file (`scripts/docs-links.ts`, which
  also follows this repository's own GitHub URLs) and type-checks, and runs
  where there is a spec, the code of the README, `start.md` and the recipes
  (`scripts/docs-snippets.ts`); every other doc — each package's README and
  `docs/**`, `docs/design` — has each fence without a `// file:` marker
  parsed as a fragment, its `@softistx/alxia*` imports checked against the built
  declarations, and a trailing comment that swallows a chained call flagged
  (`scripts/docs-snippets/docs.ts`, `syntax.ts`). A fence there begins with `// file: <path>`
  (`# file:` in YAML), and the fences of one page are the files of one
  project; `ts excerpt` shows lines of such a file or of a template, each of
  which must exist, and `ts no-check` is for what is not a program. A recipe
  that needs a Redis skips its spec without `REDIS_URL`.
