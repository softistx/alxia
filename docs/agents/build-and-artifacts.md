# The build

## The build

Every package is built by the root `build.ts`: JavaScript from `Bun.build`
with `packages: 'external'`, and the declarations from the same call,
`dts: true`: one `.d.ts` per source file the entry points reach, type checked
against the package's `tsconfig.json`, its relative imports given the `.js`
Node needs (`tsc` emitted them without one, and every re-export was lost
under `nodenext`). `build.ts` refuses an extensionless one, copies the
hand-written `.d.ts`, removes the `.aot.ts` files `dts` also writes, and
prunes what it did not write. There are no declaration maps. `typescript`
stays installed for the typecheck and the editors. Entry points are declared under `alxia.entrypoints`,
each with a matching key in `exports`, or, for a bin, in `bin`: its entry
starts with `#!/usr/bin/env bun`, `build.ts` refuses a bin with no `#!`
line and makes it executable, and `verify:artifacts` runs it from the
installed tarball with `--help`.

- **Build before typecheck and tests**: `exports` points at `dist/`.
  `bun run build`, `typecheck` and `test` go through `scripts/workspace.ts`,
  which runs a package only after every sibling it names in any dependency
  field: `bun run --filter` started dependents beside their dependencies.
- **`@softistx/alxia-react-router`'s specs build a React Router app.** They run
  `react-router build` on `packages/react-router/fixture` (about a second)
  and import the package by its published name, its `dist/`, not `./index`:
  the fixture's build imports it so, and a spec holding the source would
  set an `alxiaContext` its loaders never read. The `/vite` specs start
  Vite in process and build with the plugin on copies of the fixture,
  `packages/react-router/.fixture-*`, gitignored and removed after, with
  its `app/server.ts` and, for the default server, without it; a build
  runs with `NODE_ENV=production`, since `bun test` sets `test`.
- **A build that exits 0 is not evidence the artifact loads.**
  `bun run verify:artifacts` packs, installs and imports every package.
  It also emits the declarations of each package's `test/declarations/*.ts`
  against the install, with this repository's `@types/bun`
  (`scripts/artifacts/emit.ts`): a type an exported app's `.d.ts` must name
  and the entry does not export fails there with TS2883, and nowhere else,
  since inside the workspace a package resolves to its own folder and tsc
  names the type by a relative path. The fixtures are emitted under
  `bundler` and `nodenext`, and a consumer of every declared subpath is then
  type-checked with `skipLibCheck: false` under both
  (`scripts/artifacts/consumer.ts`), failing on the errors of `@softistx`
  packages only. What another repository's `@softistx` package breaks under
  `nodenext` is listed, each with its issue, in
  `scripts/artifacts/upstream.ts`; the entry goes once a fixed version is
  taken. A builder that adds a type to an app's
  type gets a case there. `emit.spec.ts` covers the stage without a pack,
  through a fake tsc.
