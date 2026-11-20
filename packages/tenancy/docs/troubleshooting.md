# Troubleshooting

- [`404 / no version matching, or 401 from npm.softistx.com`](#404--no-version-matching-or-401-from-npmsoftistxcom)
- [`tenancy.errors.organization-required`](#tenancyerrorsorganization-required)
- [`tenancy.errors.unknown-organization`](#tenancyerrorsunknown-organization)
- [`tenancy.errors.slug-taken`](#tenancyerrorsslug-taken)
- [`not an organization id`](#not-an-organization-id)
- [`all N database slots are taken`](#all-n-database-slots-are-taken)
- [`the tenant cache holds at least one entry`](#the-tenant-cache-holds-at-least-one-entry)
- [`rollback: "x" is in no migration list`](#rollback-x-is-in-no-migration-list)
- [`migration failed in <database>`](#migration-failed-in-database)
- [`module "x" is not registered`](#module-x-is-not-registered)
- [`collection "y" of module "x" is not wired in the tenant database`](#collection-y-of-module-x-is-not-wired-in-the-tenant-database)
- [`core collection "y" of module "x" is not wired in the core database`](#core-collection-y-of-module-x-is-not-wired-in-the-core-database)
- [`collection "y" is a tenant collection of "x" and a core collection of "z"`](#collection-y-is-a-tenant-collection-of-x-and-a-core-collection-of-z)
- [`` perOrganization needs either `databases`, or `database` and `configure` ``](#perorganization-needs-either-databases-or-database-and-configure)
- [`` perOrganization: `databases` carries its own naming and wiring, drop `database`, `size` and `configure` ``](#perorganization-databases-carries-its-own-naming-and-wiring-drop-database-size-and-configure)
- [An organisation stays `provisioning`](#an-organisation-stays-provisioning)
- [A request with a valid header is a 404](#a-request-with-a-valid-header-is-a-404)
- [A mock is not assignable to `Membership`](#a-mock-is-not-assignable-to-membership)

## `404 / no version matching, or 401 from npm.softistx.com`

**When:** `bun add` or `bun install` of `@softistx/mongo`: against npmjs with a range older than the versions below (404 / no version matching), or through a leftover `@softistx` scope entry pointing at `npm.softistx.com` without its read token (401).

**Why:** `@softistx/mongo` before 0.30.1 was never published on npmjs, which is the only registry of `@softistx`. The range `>=0.27.0 <1` still lets a resolver look for 0.27 to 0.29. The 401 comes from `npm.softistx.com` itself, which apps no longer hold a token for.

**Fix:** drop the `@softistx` scope entry from `bunfig.toml` (or `.npmrc`) and bump to `@softistx/mongo` `^0.30.1`.

## `tenancy.errors.organization-required`

A `TenancyError`, status 400, `params.header` the header name. The request
named no organisation. Send the header the store reads (`x-organization-id`, or
the `header` option), or, for a route that needs no organisation, do not ask
for the scope.

## `tenancy.errors.unknown-organization`

A `TenancyError`, status 404. The same answer on purpose for: no organisation
under that id or slug, an organisation that is `provisioning`, `archived` or
soft-deleted, a viewer who is not a member, and an anonymous request. To tell
them apart while debugging, call `tenancy.resolve(ref)` (the organisation, or
`undefined`) and your `membership` function directly.
`store.activate(id, actor)` throws it too, for an id the registry does not know
or an `archived` tenant.

## `tenancy.errors.slug-taken`

A `TenancyError`, status 409, from `provision`. Another organisation has the
slug. The registry's `create` may reject with `@softistx/mongo`'s `ConflictError`,
which `provision` turns into this; give `organizations.slug` a unique index.

## `not an organization id`

A `TypeError` from `databaseOf`, `databases.open` or `nameOf`: the value is
not 24 lowercase hex digits. Only an id from the registry reaches a database
name; resolve a slug or a header value with `resolve(ref)` first.

## `` perOrganization needs either `databases`, or `database` and `configure` ``

A `TypeError` from `perOrganization`: it got neither a `databases` cache nor
both `database` and `configure`. Pass one of the two:

```ts
perOrganization({ core, registry, membership, databases });
perOrganization({ core, registry, membership, database: 'app_org_', configure });
```

## `` perOrganization: `databases` carries its own naming and wiring, drop `database`, `size` and `configure` ``

A `TypeError` from `perOrganization`: `databases` was given together with
`database`, `size` or `configure` (even an empty `database`, or a `size` of
`0`). A cache handed in already has its naming, size and wiring, so pass only
`databases`, or let the store make its own with `database` and `configure`.
The store never closes a cache handed in as `databases`: call
`databases.close()` yourself.

## `all N database slots are taken`

A `RangeError` from `slotNaming`: the suite touched more organisations than
slots. Call `naming.reset()` (or `release(id)`) between tests, or raise the
number of slots.

## `the tenant cache holds at least one entry`

A `RangeError`: `size` must be an integer of 1 or more.

## `rollback: "x" is in no migration list`

An `UnknownMigrationError` (`tenancy.unknown-migration`): neither the core list nor the tenant list holds
that id, so nothing was reverted. Check the id with
`tenancy.migrate({ kind: 'status' })`. `migrateTenants` refuses an id the tenant
list lacks the same way.

## `migration failed in <database>`

The `cause` is the migration's error. The loop stopped at that database, so the
ones after it were not touched. Fix the migration, then run it again; the
databases already done skip it. `migrateTenants` never stops: the failing
tenant comes back as `{ ok: false, error }` and the others still run.

## `eachTenant` stops at one tenant and the rest are never visited

The default mode rejects with the first error: a tenant database that cannot be
opened, or your `fn` throwing. For a job sweep, pass `{ onError: 'collect' }`:
every tenant is visited and you get one `{ tenant, ok, value | error }` each.

```ts
const results = await tenancy.eachTenant(sweep, { onError: 'collect' });
const failures = results.filter((r) => !r.ok);
```

## An organisation stays `provisioning`

`provision` registers the organisation first, so a failing database step (no
`dbAdmin` role, a migration that throws) leaves it `provisioning` and throws.
It resolves from no request until it is `active`. Fix the cause, then call
`tenancy.prepare(id)`, then `tenancy.activate(id, actor)`; `sync()` and
`migrate()` also visit it.

```ts
await tenancy.prepare(id);
await tenancy.activate(id, actorId);
```

`activate` refuses an id the registry does not know, or an `archived` tenant,
with `tenancy.errors.unknown-organization`; an `active` tenant is returned as is.

## A request with a valid header is a 404

Check, in order: the organisation is `active`; the header is the one the store
reads (`store.header`); `membership` returns something other than `null` or
`false` for this account; and the registry's `findById` / `findBySlug` do not
hide it (soft delete).

## `module "x" is not registered`

A `ModuleWiringError` (`tenancy.module-wiring`) from `forModule`. The store was built without `modules`,
or without that module. Pass the registry, resolved:

```ts
perOrganization({ /* … */ modules: resolveModules(registered) });
```

## `collection "y" of module "x" is not wired in the tenant database`

A `ModuleWiringError` (`tenancy.module-wiring`) from `forModule`. The module, or one of its `dependsOn`,
declares a collection the tenant database's `defineMongo` wiring lacks. Wire
the registry's:

```ts
defineMongo({ client, database, collections: collectionsOf(modules) });
```

On a `single` store with no separate core, wire both lists into the one
database.

## `core collection "y" of module "x" is not wired in the core database`

A `ModuleWiringError` (`tenancy.module-wiring`) from `forModule`. A `coreCollections` entry is missing
from the core database's wiring:

```ts
defineMongo({ client, database: 'app_core', collections: coreCollectionsOf(modules) });
```

## `collection "y" is a tenant collection of "x" and a core collection of "z"`

A `ModuleWiringError` (`tenancy.module-wiring`) when the store is built. A name is in one module's
`collections` and another's `coreCollections`; on a `single` store both would
be one collection. Rename one, or declare it on one side only.

## A mock is not assignable to `Membership`

`Type '…' is not assignable to type 'Membership<…>'` on a spec's mock.

A `Membership` returns a `Promise` of `M | null | false`. A synchronous mock
returns no `Promise`, and a lookup that gives `undefined` (a missing map key, an
optional chain) is not `null` or `false`. Build it with `membershipOf`, which
awaits the answer and reads `undefined` as "not a member":

```ts
import { membershipOf } from '@softistx/alxia-tenancy';

const membership = membershipOf((tenantId) => roles[tenantId]); // or { org1: 'admin' }
```

With a map, every account is a member of a listed tenant; use a function to tell accounts apart.
