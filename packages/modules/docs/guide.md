# Guide

## Layout

One folder per module under a folder of modules, and one file other modules
may import:

```
src/modules/
  registry.ts
  accounts/module.ts   accounts/public.ts   accounts/...internals
  notes/module.ts      notes/public.ts      notes/...internals
```

`public.ts` is the module's `api`: the only file another module imports, and
only when its manifest lists the module in `dependsOn`.

## Declaring a module

```ts
import { defineModule } from '@softistx/alxia-modules';
import { api } from './public';

export const notes = defineModule({
	name: 'notes',
	dependsOn: ['accounts'],
	collections: { notes: notesCollection },
	coreCollections: {},
	typeDefs: [noteSdl],
	resolvers: { Query: { notes: listNotes } },
	services: (scope) => createNoteService(scope),
	permissions: ['notes:read', 'notes:manage'],
	defaultGrants: { editor: ['notes:read', 'notes:manage'] },
	codes: ['notes.errors.locked'],
	texts: { en: { 'notes.errors.locked': 'This note is locked.' } },
	migrations: [addNoteIndex],
	jobs: { purgeOld },
	emits: ['note.created'],
	subscribers: { 'account.closed': archiveNotes },
	api,
});
```

Every field but `name` is optional. `defineModule` returns the manifest
frozen and keeps its literal type, which the registry types read. The field
values are the host's: a collection is whatever your database layer defines
one with, `resolvers` whatever your GraphQL layer types, a migration whatever
your runner takes. The package reads their keys, never their shape.

## The registry

```ts
export const registered = [accounts, notes] as const;
export const modules = resolveModules(registered);
```

`resolveModules` checks the list and returns it in dependency order (ties keep
the list order). It throws a `ModuleGraphError` for a module named twice, a
`dependsOn` name that is not in the list, a cycle, a job name
(`<module>.<job>`) or a collection name two modules produce. Collection names prefixed by their module are a convention
for the host; nothing here enforces it.

Register the list once so the types know it:

```ts
declare module '@softistx/alxia-modules' {
	interface Register {
		modules: typeof registered;
	}
}
```

`Register` takes your own `as const` list (`registered`), not the value
`resolveModules` returns, whose type is the plain `readonly Module[]`. Without
it, `ModuleMongo<Name>` accepts any name and any collection.

## Typing the opaque slots

`collections`, `migrations`, `resolvers` and a job's `scope` and `backoff.base`
are opaque (`unknown`, `never`, `string`, `Readonly<Record<string, unknown>>`) because the host's layers define them. Type them
once, in the same `Register` merge, and the manifests and the readers follow:

```ts
declare module '@softistx/alxia-modules' {
	interface Register {
		modules: typeof registered;
		migration: Migration; // migrations, coreMigrations
		collection: CollectionConfig; // collections, coreCollections
		scope: Scope; // what a job's run receives
		duration: Duration; // a job's backoff.base
		resolvers: Resolvers<Ctx>; // resolvers: graxia's resolver map (`import type { Resolvers } from '@softistx/graxia'`)
	}
}

migrationsOf(modules); // Migration[], no cast
collectionsOf(modules); // Record<string, CollectionConfig>
jobsOf(modules)[0].job.run; // (scope: Scope, now: Date) => Promise<unknown>
resolversOf(modules); // Resolvers<Ctx>[], no cast
```

`Migration`, `CollectionConfig`, `Scope`, `Duration` and `Resolvers` above are the host's
own types; the package defines none. A registered `collection` type must accept
the collections of the kernel modules the host registers too (for example
`eventsModule`'s `_outbox` and `_inbox`), or their manifests stop compiling.

Each key is optional and independent. A slot you do not register keeps its
open type (`unknown`, `never` for `scope`, `string` for `duration`,
`Readonly<Record<string, unknown>>` for `resolvers`), so
existing code compiles unchanged. A registered slot is checked in
`defineModule`: a migration or a duration of the wrong shape is a compile error.

## Readers

| Reader | Returns |
| --- | --- |
| `typeDefsOf`, `codesOf` | the lists concatenated in order |
| `resolversOf` | the resolver maps in order, modules without any left out. With graxia's `Resolvers<Ctx>` registered as the `resolvers` slot (`import type { Resolvers } from '@softistx/graxia'`), `createSchema<Ctx>()({ typeDefs, resolvers: resolversOf(modules) })` takes it with no cast; unregistered it is `Readonly<Record<string, unknown>>[]`, which graxia refuses |
| `permissionsOf` | every permission once |
| `defaultGrantsOf` | permissions by role, merged across modules |
| `collectionsOf`, `coreCollectionsOf` | collections by name |
| `migrationsOf`, `coreMigrationsOf` | migrations in order, a module after its `dependsOn` |
| `assertJobQueues` | `(jobs, hasQueue)`: throws `ModuleGraphError` `modules.job-without-queue` naming each module and its jobs when `hasQueue(module)` is false |
| `jobsOf` | `{ name: '<module>.<job>', module, job }` for each job; two modules giving the same name is a `ModuleGraphError`, which `resolveModules` also throws |
| `textsOf` | `{ [locale]: { [key]: text } }`, a key repeated in one locale is refused |

Pass them the resolved list so the order is the dependency order.

## Jobs

```ts
const purgeOld: ModuleJob = {
	schedule: { cron: '0 3 * * *', timezone: 'UTC' },
	attempts: 3,
	backoff: { base: '1m' },
	run: async (scope, now) => { /* work for one scope */ },
};
```

The host decides what a scope is and runs `jobsOf(modules)` on its queue under
each `name`. The package schedules nothing.

A module whose jobs have no queue on the host is a boot error. `assertJobQueues`
throws it as a `ModuleGraphError` with the code `modules.job-without-queue`, so
the host matches on `code` like every other module-graph failure:

```ts
import { assertJobQueues, jobsOf } from '@softistx/alxia-modules';

const queues = new Map<string, unknown>(); // module name -> the host's queue
assertJobQueues(jobsOf(modules), (module) => queues.has(module));
```

## Typing collection access

`ModuleMongo<'notes'>` is the record of collections `notes` owns plus those of
the modules in its `dependsOn` (direct dependencies only, not transitive: if `comments` depends on `notes` and `notes` on `accounts`, `comments` does not see `accounts`' collections). A name outside it
is a compile error:

```ts
declare const mongo: ModuleMongo<'notes'>;
mongo.notes; // ok
mongo.accounts; // ok, accounts is in dependsOn
mongo.billing; // error: Property 'billing' does not exist
```

To narrow a host handle, use `ModuleHandle<Name, Handle>`. `Handle` must have
a `db` keyed by collection name and a `transaction` taking a callback:

```ts
interface Handle {
	readonly db: { notes: Notes; accounts: Accounts; billing: Billing };
	transaction<T>(fn: (tx: Handle) => Promise<T>): Promise<T>;
}

declare const handle: ModuleHandle<'notes', Handle>;
handle.db.notes; // ok
handle.db.billing; // error: not owned by notes nor in its dependsOn
await handle.transaction(async (tx) => {
	tx.db.accounts; // ok
	tx.db.billing; // error: tx is narrowed too
});
```

`ModuleHandle` and `ModuleCoreHandle` also drop `databases` and `clients`, so a
module cannot reach past its boundary through them, and they rebind `as` and
`withSession` so they answer the narrowed handle too.

`ModuleCoreMongo<Name>` and `ModuleCoreHandle<Name, Handle>` do the same for
`coreCollections`, the core database's. `@softistx/alxia-tenancy`'s `forModule` hands
both from a request's scope.

```ts
interface CoreHandle {
	readonly db: { accounts: Accounts; audit: Audit };
	transaction<T>(fn: (tx: CoreHandle) => Promise<T>): Promise<T>;
}

declare const core: ModuleCoreHandle<'notes', CoreHandle>;
core.db.accounts; // ok, a core collection of notes or its dependsOn
core.db.audit; // error: not one of notes' core collections
```

## Testing boundaries

`assertBoundaries` needs Bun: it reads files with `Bun.Glob` and `Bun.file`.

```ts
await assertBoundaries(modules, 'src/modules/**/*.ts', {
	root: process.cwd(), // the folder the glob is relative to (default)
	modulesDir: 'src/modules', // default: the glob's literal prefix
	surface: 'public', // default
});
```

- `root`: the folder the glob is relative to. Default: the working directory.
- `modulesDir`: the folder holding one folder per module, relative to `root`.
  Default: the literal prefix of the glob (`src/modules/` above).
- `surface`: the one thing another module may import. `'public'` accepts
  `public.ts`, `public/index` and the `public` folder itself.

It throws one error listing every violation: a module importing a file of
another module other than its surface, or importing its surface without
naming it in `dependsOn`. Relative imports are followed (and `aliases` ones,
in the config form below); other bare imports are ignored. Spec files and
folders that are not a registered module are skipped. A specifier may carry
`.js` or `.ts`: `../pricing/public.js` is the surface `public`.

### Several roots, layers and aliases

A host with a kernel and a business layer passes a config object in place of
the glob (the glob form stays as it is):

```ts
await assertBoundaries(modules, {
	root: process.cwd(), // the folder the paths below are relative to (default)
	roots: [
		{ dir: 'src/kernel', surface: 'index' },
		{ dir: 'src/modules', surface: 'public' },
	],
	layers: ['src/kernel', 'src/modules'],
	aliases: { '@/': 'src/' },
});
```

- `roots`: each folder holds one folder per module, and is held to its own
  `surface` (default `public`). The `.ts` and `.tsx` files under it are read.
- `layers`: folders, lowest first. A file of a layer may not import a file
  of a later one, so the kernel above may not import a module. Pass a list of
  lists for several independent orders. Layer folders are read too, and the
  rule covers every file in them, registered module or not.
- `aliases`: an import prefix and the folder it stands for, relative to
  `root`. An alias import is followed like a relative one; other bare imports
  (packages) are ignored. A prefix matches at a `/` boundary, so `@/` or `@`
  stand for `@/x` and never for `@nxgt/x`; the longest prefix wins.
- The roots and layers are read as `.ts`, `.tsx`, `.mts`, `.cts`, `.js`,
  `.jsx`, `.mjs` and `.cjs`.
- The config form takes no third argument: `modulesDir`, `surface` and `root`
  of `BoundaryOptions` belong to the glob form, and passing them throws. Put
  `root` in the config and the surface on each root.

Each violation names its rule: `only via public.ts`, `not in dependsOn`, or
`layer "src/kernel" may not import layer "src/modules"`.

### Without the filesystem

`boundaryViolations(files, registry, { surface, modulesRoot })` is the pure
version, for your own fixtures. `files` is `Record<absolutePath, sourceText>`,
`modulesRoot` the absolute path of the modules folder:

```ts
const found = boundaryViolations(
	{ '/app/src/modules/notes/a.ts': 'import "../billing/prices";' },
	modules,
	{ modulesRoot: '/app/src/modules', surface: 'public' },
);
// [{ file: '/app/src/modules/notes/a.ts', imported: '../billing/prices', rule: 'only via public.ts' }]
```

It also takes `BoundaryCheck`, `{ roots, layers, aliases, root }` with
absolute paths, in place of `{ modulesRoot, surface }`; `root` only shortens
the layer names in the messages (they are absolute without it):

```ts
const found = boundaryViolations(
	{ '/app/src/kernel/users/a.ts': 'import "@/modules/notes/public";' },
	modules,
	{
		roots: [{ dir: '/app/src/modules', surface: 'public' }],
		layers: ['/app/src/kernel', '/app/src/modules'],
		aliases: { '@/': '/app/src/' },
		root: '/app',
	},
);
// [{ file: '/app/src/kernel/users/a.ts', imported: '@/modules/notes/public', rule: 'layer "src/kernel" may not import layer "src/modules"' }]
```

`importsOf(text)` returns the import specifiers of a source text, type-only
imports, re-exports and dynamic imports included.

## Types

`Module` and `ModuleDefinition` (the manifest as read and as declared),
`ModuleJob` and `NamedJob` (a job, and a job with its `<module>.<job>` name),
`ModuleName` (the registered names), `Registered` (the registered list),
`CollectionsOf` and `CoreCollectionsOf` (every collection, by name),
`SlotOf` and `JobScope` (the registered slot types),
`ViewOf` (the manifest of a module and of its direct dependencies),
`ModuleMongo` and `ModuleHandle` (above), `BoundaryOptions`,
`BoundaryConfig`, `BoundaryRoot`, `BoundaryCheck` and `BoundaryViolation` (the
boundary test).
