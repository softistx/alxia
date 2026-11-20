# @softistx/alxia-modules

> Moved from `@alxia/modules`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

Modules for an application: one manifest per module (its collections, GraphQL,
permissions, texts, migrations, jobs and events), a registry resolved in
dependency order, collection access typed to what a module owns or depends
on, and a test that holds the boundaries between modules. No dependency, and
no tie to a database, a GraphQL server or the rest of alxia.

```sh
bun add @softistx/alxia-modules
bun add -d typescript
```

## In 30 seconds

```ts
// src/modules/notes/module.ts
import { defineModule } from '@softistx/alxia-modules';

export const notes = defineModule({
	name: 'notes',
	dependsOn: ['accounts'],
	collections: { notes: notesCollection },
	typeDefs: [noteSdl],
	permissions: ['notes:read', 'notes:manage'],
	defaultGrants: { editor: ['notes:read', 'notes:manage'] },
	texts: { en: { 'notes.errors.locked': 'This note is locked.' } },
});

// src/modules/registry.ts
import { resolveModules } from '@softistx/alxia-modules';

export const registered = [accounts, notes] as const;
export const modules = resolveModules(registered); // dependency order, checked

declare module '@softistx/alxia-modules' {
	interface Register {
		modules: typeof registered;
		// also: migration, collection, scope, duration (typed slots, see docs/guide.md)
	}
}
```

The application reads everything from the resolved list, never from a module
by name:

```ts
import { migrationsOf, permissionsOf, textsOf, typeDefsOf } from '@softistx/alxia-modules';

typeDefsOf(modules); // GraphQL SDL, dependency order
permissionsOf(modules); // every permission once
migrationsOf(modules); // a module after what it depends on
```

Type a module's database access to what it may touch:

```ts
import type { ModuleMongo } from '@softistx/alxia-modules';

type NotesDb = ModuleMongo<'notes'>; // its collections and accounts'
```

Hold the boundaries in a spec:

```ts
import { assertBoundaries } from '@softistx/alxia-modules';

test('modules only meet through public.ts', async () => {
	await assertBoundaries(modules, 'src/modules/**/*.ts');
});
```

Several roots, a layer rule and path aliases take a config object instead of the glob:

```ts
await assertBoundaries(modules, {
	roots: [
		{ dir: 'src/kernel', surface: 'index' },
		{ dir: 'src/modules', surface: 'public' },
	],
	layers: ['src/kernel', 'src/modules'], // lowest first: the kernel may not import a module
	aliases: { '@/': 'src/' },
});
```

`assertBoundaries` needs Bun (it reads files with `Bun.Glob` and `Bun.file`); the
rest of the package is plain TypeScript.

## API

| Export | What it does |
| --- | --- |
| `defineModule(definition)` | the manifest, frozen, with its literal type kept |
| `resolveModules(list)` | checks the list and returns it in dependency order; throws `ModuleGraphError` |
| `typeDefsOf`, `codesOf`, `permissionsOf`, `emitsOf`, `defaultGrantsOf`, `collectionsOf`, `coreCollectionsOf`, `migrationsOf`, `coreMigrationsOf`, `jobsOf`, `textsOf`, `resolversOf` | what the host reads from a resolved list (`resolversOf` needs the `resolvers` slot registered to pass to graxia without a cast) |
| `assertBoundaries(registry, glob \| config, options)` | a test helper: throws listing every import that breaks the boundaries, with its rule (Bun only); `config` is `{ root, roots, layers, aliases }` |
| `boundaryViolations(files, registry, options)`, `importsOf(text)` | the pure checker, and the import scanner it uses |
| `assertJobQueues(jobs, hasQueue)` | throws `ModuleGraphError` `modules.job-without-queue` for each module whose jobs the host has no queue for, naming the module and its jobs; `hasQueue(module)` is the host's lookup |
| `ModuleGraphError`, `ModuleGraphErrorCode` | the error `resolveModules` and the readers throw: a `code` (`modules.duplicate-module`, `modules.unknown-dependency`, `modules.dependency-cycle`, `modules.duplicate-declaration`, `modules.job-without-queue`) and a message. `permissionsOf`, `emitsOf` and `jobsOf` throw it for a permission, an event type or a qualified job name two modules declare, never merging silently |
| `Register` | merged by the app to name its registry and to type the slots `migration`, `collection`, `scope`, `duration` and `resolvers` once |
| `ModuleMongo`, `ModuleHandle`, `ModuleCoreMongo`, `ModuleCoreHandle`, `ModuleName`, `CollectionsOf`, `CoreCollectionsOf`, `ViewOf`, `Registered`, `SlotOf`, `JobScope` | the types derived from the registry |
| `Module`, `ModuleDefinition`, `ModuleJob`, `NamedJob`, `BoundaryOptions`, `BoundaryConfig`, `BoundaryRoot`, `BoundaryCheck`, `BoundaryViolation` | the other types |

`typescript` is the only peer, for the declarations.

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/modules/docs/guide.md): declaring a module, the registry and its readers, jobs, typed collection access, testing boundaries.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/modules/docs/troubleshooting.md): an error message, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/modules/docs/roadmap.md): what is coming, and what is not planned.
- [Recipes](https://github.com/softistx/alxia/blob/develop/docs/recipes/README.md): [Start in 5 minutes](https://github.com/softistx/alxia/blob/develop/docs/start.md).

## License

MIT
