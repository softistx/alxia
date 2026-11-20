# Troubleshooting

- [`module "x" is registered twice`](#module-x-is-registered-twice)
- [`module "x" depends on "y", which is not registered`](#module-x-depends-on-y-which-is-not-registered)
- [`dependency cycle: a -> b -> a`](#dependency-cycle-a---b---a)
- [`collection "x" is declared by two modules`](#collection-x-is-declared-by-two-modules)
- [`job "a.b.c" is declared by two modules`](#job-abc-is-declared-by-two-modules)
- [`module "x" has no queue for its jobs "x.y"`](#module-x-has-no-queue-for-its-jobs-xy)
- [`text (en) "k" is declared by two modules`](#text-en-k-is-declared-by-two-modules)
- [`module boundaries broken`](#module-boundaries-broken)
- [`assertBoundaries: options (…) belong to the glob form`](#assertboundaries-options--belong-to-the-glob-form)
- [`assertBoundaries: roots must name at least one folder`](#assertboundaries-roots-must-name-at-least-one-folder)
- [`Property 'x' does not exist on type ModuleMongo`](#property-x-does-not-exist-on-type-modulemongo)
- [`Type '"x"' does not satisfy the constraint` on `ModuleMongo<'x'>`](#type-x-does-not-satisfy-the-constraint-on-modulemongox)
- [`ModuleHandle` rejects my handle](#modulehandle-rejects-my-handle)
- [A migration or `backoff.base` is not assignable](#a-migration-or-backoffbase-is-not-assignable)
- [A job's `scope` is `never`](#a-jobs-scope-is-never)

## `module "x" is registered twice`

Two manifests share a `name`, often one module listed twice in the registry
array. List each once.

## `module "x" depends on "y", which is not registered`

`dependsOn` names a module absent from the list given to `resolveModules`.
Add `y` to the list or fix the spelling.

## `dependency cycle: a -> b -> a`

Modules depend on each other. Move what both need into a third module, or
into infrastructure outside the modules, and have both depend on it.

## `collection "x" is declared by two modules`

The message ends with the two modules, `("a" and "b")`. (Also `core collection "x"`.) Two modules declare the same collection name.
Rename one; prefixing names with their module (`notes_items`) avoids it.

## `job "a.b.c" is declared by two modules`

`jobsOf` names each job `<module>.<job>`, and two modules can produce the same name: module `a.b` with job `c`, and module `a` with job `b.c`. The message ends with the two modules, `("a.b" and "a")`. Rename the job or the module; the name is the host's queue key, so it must be unique.

## `module "x" has no queue for its jobs "x.y"`

`assertJobQueues` throws it (`ModuleGraphError`, code `modules.job-without-queue`) when `hasQueue(module)` is false for a module that declares jobs. The message names each such module and its qualified jobs, and several modules are separated by `;`. Create a queue for the module in the host, or take its jobs out of the list passed in.

```ts
assertJobQueues(jobsOf(modules), (module) => queues.has(module));
```

## `text (en) "k" is declared by two modules`

Two modules give the same key for a locale; the message ends with them, `("x" and "y")`. Prefix keys with the module name.

## `module boundaries broken`

`assertBoundaries` throws `module boundaries broken:` and one line per
violation, `<file> imports "<specifier>": <rule>`, the file relative to `root`
and the specifier as written in the source. The rule is one of:

- `only via public.ts`: the import reaches a file inside another module.
  Import its `public.ts` instead, or move the shared code out of both modules.
- `not in dependsOn`: the import reaches another module's surface but the
  importing module does not list it. Add it to `dependsOn` if the dependency
  is real.
- `layer "src/kernel" may not import layer "src/modules"`: a file of a lower
  layer (earlier in `layers`) imports a higher one, by a relative path or an
  alias. Invert the dependency (the module calls the kernel, or the kernel
  takes the module's part as a parameter), or move the shared code down.
- An alias import is not reported: its prefix is missing from `aliases`, or
  its folder is not under a root or a layer. Prefixes are matched at a `/`
  boundary, longest first (`@` never takes `@nxgt/x`), and the folder is
  relative to `root`.

## `assertBoundaries: options (…) belong to the glob form`

A config object was passed with a third argument. Drop it: put `root` in the
config and the `surface` on each entry of `roots`.

## `assertBoundaries: roots must name at least one folder`

The config's `roots` is empty. List each folder holding one folder per module.

## `Property 'x' does not exist on type ModuleMongo`

The module neither owns collection `x` nor lists its owner in `dependsOn`.
Add the owner to `dependsOn` (and to the manifest's list) or stop using it.
If every collection is accepted instead, the `Register` augmentation is
missing: see the [guide](guide.md#the-registry).

## `Type '"x"' does not satisfy the constraint` on `ModuleMongo<'x'>`

With a `Register` augmentation, the name must be a registered module. Fix the
spelling, or add the module to the `as const` list.

## `ModuleHandle` rejects my handle

`ModuleHandle<Name, Handle>` needs `Handle` to have a readonly `db` object and
a `transaction` method. Add the missing member to the handle type; see the
[guide](guide.md#typing-collection-access).

## `Property 'databases' does not exist` (or `'clients'`)

`ModuleHandle` and `ModuleCoreHandle` omit `databases` and `clients` on purpose:
they are the host's way to reach other modules' collections. A module works
through `db` and `transaction` only. If the host needs them, use its own
unnarrowed handle outside the module.

## A migration or `backoff.base` is not assignable

`Type '{ id: number }' is not assignable to type 'Migration'` (or to
`Duration`) in `defineModule`. The host registered a `migration` or `duration`
slot on `Register`, and the manifest value does not have that shape. Fix the
value, or the registered type if it is too narrow. Removing the key from
`Register` restores the open type.

## `Type 'Readonly<Record<string, unknown>>[]' is not assignable to type 'Resolvers<Ctx> | readonly Resolvers<Ctx>[]'`

`TS2322` on `resolvers: resolversOf(modules)` passed to graxia's
`createSchema()`. No `resolvers` slot is registered, so the maps keep their open
type, which graxia's resolver map does not accept. Register it once (`Ctx` stands
for your app's own context type):

```ts
import type { Resolvers } from '@softistx/graxia';

declare module '@softistx/alxia-modules' {
	interface Register {
		resolvers: Resolvers<Ctx>;
	}
}
```

## A job's `scope` is `never`

`Argument of type 'X' is not assignable to parameter of type 'never'` when
calling `job.run(scope, now)`. No `scope` slot is registered, so `run` takes
`never`. Register it once:

```ts
declare module '@softistx/alxia-modules' {
	interface Register {
		scope: Scope;
	}
}
```
