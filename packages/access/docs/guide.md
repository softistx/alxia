# Guide

## Permissions

A permission is `<area>:read` or `<area>:manage`, or an action the host
declares: the area in lower case, digits and `_`, then `read` (see) or
`manage` (change). The `Permission` type
is that shape, and `isPermission(value)` checks a string. A module declares
the ones it guards in `permissions` and says which roles hold them by default
in `defaultGrants`. `read` and `manage` are always allowed; for a narrower
action the host lists it in `createAccess`' `actions` (see below):

```ts
import { defineModule } from '@softistx/alxia-modules';

export const billing = defineModule({
	name: 'billing',
	permissions: ['billing:read', 'billing:manage'],
	defaultGrants: {
		accountant: ['billing:read', 'billing:manage'],
		member: ['billing:read'],
	},
});
```

A module grants only permissions it declares itself. A module that is meant
to be mounted in several applications names generic tiers in its factory and
maps them to the host's role names before calling `defineModule`.

## The catalogue

The host supplies its roles. `createAccess` merges every module's grants
into one matrix, frozen row by row:

```ts
import { createAccess } from '@softistx/alxia-access';
import { resolveModules } from '@softistx/alxia-modules';

const modules = resolveModules([billing]);

export const access = createAccess(modules, {
	roles: ['owner', 'accountant', 'member'],
	all: 'owner',
});

access.permissions; // ['billing:read', 'billing:manage'], in registry order
access.permissionsOf('member'); // ['billing:read']
access.roleCan('accountant', 'billing:manage'); // true
```

`all` names the role that holds every declared permission, whatever the
grants say. Leave it out when no role does. Call `createAccess` once, at
boot: it throws an `AccessCatalogueError` for a permission that is badly
spelled or declared twice, a grant to a role the host did not supply and a
grant of a permission the module does not declare. See
[troubleshooting](troubleshooting.md).

## Actions beyond read and manage

A warehouse role may receive goods on an order without editing it. The host
declares the action, a module lists `orders:receive` in its `permissions` and
grants it like any other, and `all` holds it too:

```ts
const orders = defineModule({
	name: 'orders',
	permissions: ['orders:read', 'orders:manage', 'orders:receive'],
	defaultGrants: { warehouse: ['orders:read', 'orders:receive'] },
});

const access = createAccess([orders], {
	roles: ['admin', 'warehouse'],
	all: 'admin',
	actions: ['receive'],
});

await requirePermission(ctx, 'orders:receive');
```

An action is lower case, digits and `_`. One that is not in `actions` is still
an `access.invalid-permission` boot error. The `Permission` type accepts any
`<area>:<action>`; the boot check is what refuses an undeclared action.

## Guarding an operation

A guard reads a context with the viewer, the catalogue and the request's
lazy scope (`lazyScope` from `@softistx/alxia-tenancy` resolves it once and keeps its
refusals):

```ts
import { requirePermission } from '@softistx/alxia-access';
import { lazyScope } from '@softistx/alxia-tenancy';

const ctx = { viewer, access, scope: lazyScope(store, request, viewer) };

export async function createInvoice() {
	const scope = await requirePermission(ctx, 'billing:manage');
	// scope.mongo is the tenant's database as the viewer
}
```

`ctx` is a `GuardContext<Scope>`; its `viewer` is a `Viewer`, `{ id: string }`
or `null`. A guard of your own throws the same refusals with
`unauthenticated()` and `forbidden(permission)`, the factories the built-in
guards use.

Refusals come in a fixed order: 401 `auth.errors.unauthenticated` without a
viewer (before the scope is read), then the scope's own (400
`tenancy.errors.organization-required`, 404
`tenancy.errors.unknown-organization`, the same for an unknown tenant and a
non-member so existence is never probed), then 403 `auth.errors.forbidden`
with `params.permission`.

The refusal codes keep the `auth.errors.` and `tenancy.errors.` namespaces
rather than `access.` or `tenancy.`: they are the keys an existing host's i18n
catalogue already translates, and they stay consistent with `perOrganization` and
its `x-organization-id` header. Only the boot errors (a developer's, never shown
to a user) are namespaced by package: `access.*`, `modules.*`.

The scope's `member` is the role by default (`Membership<Role>`). When the
membership answers a record, give `roleOf`:

```ts
import { createAccess } from '@softistx/alxia-access';

export const access = createAccess(modules, {
	roles: ['owner', 'member'],
	roleOf: (member: { role: 'owner' | 'member' }) => member.role,
});
```

The permission arguments of every guard are typed `Permission`. A literal
passes; a `string` variable does not until it is checked, or comes from an
`as const` list:

```ts
import { isPermission, requirePermission } from '@softistx/alxia-access';

if (isPermission(name)) await requirePermission(ctx, name);

const needed = ['notes:read', 'notes:manage'] as const;
await requirePermission(ctx, needed[0]);
```

### Own data: `requireSelf`

What belongs to one account is never opened by a grant:

```ts
import { requireSelf } from '@softistx/alxia-access';

await requireSelf(ctx, userId); // 403 unless the viewer is userId
await requireSelf(ctx, userId, { or: 'members:manage' }); // or a holder of that permission
```

### Flags and fields: `can`

`can(ctx, 'billing:manage')` answers a boolean for a field such as
`viewer.canManage`; no viewer is `false`.

### A module's two guards

```ts
import { permissionsReadWrite } from '@softistx/alxia-access';

export const { reading, writing } = permissionsReadWrite(
	'billing:read',
	'billing:manage',
	(scope) => ({ mongo: scope.mongo }),
);
```

The third argument selects what a service is built from. `scopeOf({ read,
write }, select)` does the same for guards of your own, and
`membersReadPermissionWrites('billing:manage')` lets any member read.

## Single-tenant hosts

On `@softistx/alxia-tenancy`'s `single` store the scope's `member` is `undefined`: no
membership is checked. Say which role the viewer has from the viewer
itself, since the store gives nothing else:

```ts
import { createAccess } from '@softistx/alxia-access';

export const access = createAccess(modules, {
	roles: ['owner', 'member'],
	all: 'owner',
	roleOf: (_member: undefined, viewer) => roleOfAccount(viewer.id),
});
```

`roleOf` may be async. Plugins and their guards run unchanged in both modes.

## Mapping refusals to the host's error codes

The guards throw `AccessError`; the tenancy layer throws `TenancyError`.
Both carry `code`, `status` and `params`. Map them once to the host's error
type:

```ts
import { type Refusal, refusalMapper, withRefusals } from '@softistx/alxia-access';

// HostError is the host's own error class
const toHost = (refusal: Refusal) =>
	new HostError(refusal.code, refusal.status, refusal.params);

// as the GraphQL server's error hook
export const mapError = refusalMapper(toHost);

// or around one resolver
export const guarded = withRefusals(toHost, async () => 'ok');
```

Anything that is not a refusal passes through untouched.
