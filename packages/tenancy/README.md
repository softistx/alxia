# @softistx/alxia-tenancy

> Moved from `@alxia/tenancy`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

Tenancy for an application on `@softistx/mongo`:
one contract, `TenantStore`, and two strategies behind it. `perOrganization`
keeps a core database (accounts, the organisation registry, cross-organisation
data) and one database per organisation; `single` keeps one database and one
fixed tenant. A request names its organisation in a header, and the scope it
gets is that organisation's database, so a resolver never builds a database
name and a query cannot reach another organisation's data.

```sh
bun add @softistx/alxia-tenancy @softistx/alxia-modules @softistx/mongo mongodb
bun add -d typescript
```

`@softistx/mongo` is public on npmjs: no scope entry or token is needed.

## In 30 seconds

```ts
import { connectMongo, defineMongo, openMongo } from '@softistx/mongo';
import { perOrganization } from '@softistx/alxia-tenancy';

const { client } = await connectMongo(process.env.MONGO_URI!);

// The host's core database: the registry of organisations, accounts...
const core = await openMongo(
	defineMongo({ client, database: 'app_core', collections: coreCollections }),
);

export const tenancy = perOrganization({
	core,
	registry, // the port over your `organizations` collection, see the guide
	database: 'app_org_', // databases are named `app_org_<id>`
	configure: (database) =>
		defineMongo({ client, database, collections: tenantCollections }),
	membership: async (organizationId, accountId) =>
		(await roleOf(organizationId, accountId)) ?? null, // null: not a member
});
```

Already have a cache from `createTenantDatabases` (shared with jobs and
tests)? Pass `databases` instead of `database` and `configure`: the store
reuses it and never closes it, the host does.

```ts
import { createTenantDatabases, perOrganization } from '@softistx/alxia-tenancy';

const databases = createTenantDatabases({ database: 'app_org_', configure });

perOrganization({ core, registry, databases, membership });
```

## A request's scope

```ts
const scope = await tenancy.scope(request, viewer); // viewer: { id } or null

scope.tenant; // the organisation record
scope.mongo; // ITS database, writes stamped with the viewer
scope.core; // the host's core database
scope.member; // what `membership` answered, a role for instance
```

It throws a `TenancyError` with a `code`, a `status` and `params` to map to
your own errors: `tenancy.errors.organization-required` (400, header missing),
`tenancy.errors.unknown-organization` (404, for an unknown, not-active or
not-member organisation alike, so a caller learns nothing about which exist).

Resolve the scope once per request, only when something asks:

```ts
import { lazyScope } from '@softistx/alxia-tenancy';

const getScope = lazyScope(tenancy, request, viewer);
const { mongo } = await getScope(); // the same promise every time
```

## A module's handles

`@softistx/alxia-modules` is a required peer. The `modules` option is optional:
without it, `forModule` throws `module "x" is not registered`.

Give the store your registry and plugin code touches only the handles of its
module, typed through `Register`; it never names a database:

```ts
import { resolveModules } from '@softistx/alxia-modules';

const modules = resolveModules(registered);
const tenancy = perOrganization({ /* … */ modules });

const scope = await tenancy.scope(request, viewer);
const { mongo, core } = tenancy.forModule(scope, 'notes');
mongo.db.notes; // the module's tenant collections and its `dependsOn` ones
core.db.accounts; // its `coreCollections`, on the core database
```

`collections` land in the tenant's database, `coreCollections` in the core
one; on the `single` store both are the same database. `forModule` also takes
`{ mongo, core: tenancy.core }` for the tenant `eachTenant` hands you. It throws
a `ModuleWiringError` for a module the registry lacks, or a collection your
`defineMongo` wiring does not hold (wire it with `collectionsOf(modules)` and
`coreCollectionsOf(modules)`). Provision, `sync` and `migrate` take the
migrations from the registry (`migrationsOf`, `coreMigrationsOf`), sorted by id,
then run those of `migrations` and `coreMigrations` after them, in the order
given and never re-sorted.

## The header, id or slug

The header is `x-organization-id` by default and names the organisation by id
or by slug, in any case. Change it with `header`:

```ts
perOrganization({ /* … */ header: 'x-tenant-id' });
```

The default is exported as `DEFAULT_HEADER`. Only an `active` organisation resolves. Outside a request,
`tenancy.resolve(ref)` does the same lookup.

## Every tenant, for a job

```ts
await tenancy.eachTenant(async (tenant, mongo) => {
	await mongo.db.outbox.deleteMany({ sentAt: { $lt: cutoff } });
}); // the active organisations, one after the other

await tenancy.eachTenant(visit, { withDeleted: true }); // every registered one

// keep going when a tenant fails (database unreachable, `fn` throws)
const results = await tenancy.eachTenant(visit, { onError: 'collect' });
const failed = results.filter((r) => !r.ok); // { tenant, ok: false, error }
// the others are { tenant, ok: true, value }
```

By default the first failure rejects and the later tenants are not visited.

## Provision, sync, migrate

```ts
const tenant = await tenancy.provision({ slug: 'north', name: 'North' }, actorId);
// registered as `provisioning`, database synced and migrated, then `active`

// throws a TenancyError `tenancy.errors.slug-taken` (409) when the slug is taken

// a failed `provision` leaves the tenant `provisioning`: fix the cause, then
await tenancy.prepare(tenant.id);
await tenancy.activate(tenant.id, actorId); // `perOrganization`; active tenants are returned as is

await tenancy.sync(); // `db:sync`: the core, then every organisation
await tenancy.migrate({ kind: 'apply', dryRun: false }); // `db:migrate`
await tenancy.migrate({ kind: 'rollback', to: '2026-10-27-marker', dryRun: true });

// tenants only (the host migrates its core itself): indexes, then migrations, on each one
const results = await tenancy.migrateTenants({ kind: 'apply', dryRun: false });
const failed = results.filter((r) => !r.ok); // `{ tenant, database, error }`; the others still ran
```

The migration lists the modules declare are sorted by id (string order, `<`), so a
new migration of one module that sorts before an applied one of another is
applied, not refused. The explicit `migrations` / `coreMigrations` run after
them, in the order given, never re-sorted: a deployed list keeps its order.

## One database

For a host that serves one organisation, the same contract with no header and
no membership check:

```ts
import { single } from '@softistx/alxia-tenancy';

export const tenancy = single({
	mongo, // the one database
	tenant: { id: 'main', slug: 'main', name: 'Main' },
	migrations,
});
```

Code written against `TenantStore` runs on both stores unchanged.

## Test databases

`slotNaming` names databases `<prefix>_slot1`, `<prefix>_slot2`… so a suite
creates a bounded number of them, however many organisations it provisions:

```ts
import { slotNaming } from '@softistx/alxia-tenancy';

const database = slotNaming('app_test', 4);
perOrganization({ /* … */ database });
database.reset(); // between tests
```

## API

| Export | What it does |
| --- | --- |
| `perOrganization(options)`, `PerOrganizationOptions`, `PerOrganizationStore` | the core database plus one database per organisation |
| `single(options)`, `SingleOptions`, `SingleStore` | one database, one fixed tenant |
| `TenantStore` | the contract both answer: `resolve`, `tenantOf`, `databaseOf`, `scope`, `forModule`, `eachTenant`, `provision`, `prepare`, `sync`, `migrate`, `migrateTenants`, `close` |
| `lazyScope(store, request, viewer)` | a request's scope, resolved once, on first use |
| `viewerMemberships(membership, viewer)`, `ViewerMemberships` | the viewer's membership in any tenant, read once per request |
| `slotNaming(prefix, slots)`, `SlotNaming`, `DatabaseNaming` | `<prefix>_slot<n>` database names for tests, and the type of a `database` option (a prefix or a function from the tenant id) |
| `createTenantDatabases(options)`, `TenantDatabases`, `TenantDatabasesOptions`, `isTenantId`, `dbOf` | the bounded cache of tenant `Mongo`s, the check on ids that reach a database name, the driver's `Db` under a `Mongo` |
| `ModuleScope`, `ModuleSource` | what `forModule` returns (`mongo`, `core`) and takes: a scope, or `{ mongo, core: store.core }` for the tenant `eachTenant` visits |
| `TenancyError`, `TenancyErrorCode`, `UnknownMigrationError`, `ModuleWiringError` | the refusals (`tenancy.errors.*`, see below) and the two boot errors, with the codes `tenancy.unknown-migration` and `tenancy.module-wiring` |
| `organizationRequired(header)`, `unknownOrganization()`, `slugTaken(slug)` | the `TenancyError`s the stores throw, for a host's own store or spec to throw the same ones |
| `DEFAULT_HEADER` | `'x-organization-id'`, the header when `header` is not given |
| `membershipOf(source)` | a `Membership` for a spec, from a plain function (sync or async) or a `{ [tenantId]: answer }` map; `undefined` reads as not a member; with a map, every account is a member of a listed tenant; use a function to tell accounts apart |
| `noMembers` | a `Membership` that admits nobody, for a spec or a locked-down host |
| `Tenant`, `TenantStatus`, `TenantRegistry`, `TenantResult`, `EachTenant`, `Membership`, `TenantScope`, `Viewer`, `Resolution`, `EachTenantOptions`, `MigrationLists`, `MigrateMode`, `MigrationOutcome`, `TenantMigration` | the types (`Viewer` is `{ id }`; `@softistx/alxia-access` has its own of the same shape) |

### Refusal codes

A request that cannot be served gets a `TenancyError` whose `code` is
`tenancy.errors.organization-required` (400), `tenancy.errors.unknown-organization`
(404) or `tenancy.errors.slug-taken` (409). These codes keep their `tenancy.errors.`
namespace on purpose: they are the keys an existing host's i18n catalogue already
translates, and they match the `x-organization-id` header and the `perOrganization`
name the host already speaks. Renaming them would break every translation for no gain.
The boot errors (`tenancy.module-wiring`, `tenancy.unknown-migration`) are a different
kind: a developer's, never shown to a user, so they use the kernel's boot shape
(`tenancy.<reason>` and a message).

Peers: `@softistx/alxia-modules`, `@softistx/mongo`, `mongodb` (`>=7.7.0 <9`), `typescript`. Driver 8 needs `@softistx/mongo` 0.36.0 or later.

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/tenancy/docs/guide.md): the registry port, a request's scope, jobs, provisioning, migrations, the single store, testing.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/tenancy/docs/troubleshooting.md): an error message, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/tenancy/docs/roadmap.md): what is coming, and what is not planned.

## License

MIT
