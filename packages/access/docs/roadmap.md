# Roadmap

What `@softistx/alxia-access` gives an app, and what is coming. This page is a
direction, not a commitment.

## Now

- **The first release.** The `<area>:read|manage` permission, the role
  catalogue built from the module registry with its boot errors, the request
  guards, and the refusal mapping hook.

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-access` (it was `@alxia/access`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

- **Viewer permissions for a shell.** The permissions a viewer holds in a
  tenant, exposed so a UI shell can filter its menus.

## Later

Nothing scheduled yet.

## Not planned

- **Several roles per member, or per-user grants.** A member has one role
  per tenant; the matrix is the modules' defaults.
- **A GraphQL server or a database.** The host brings them.

## Shipped

- **Actions beyond read and manage.** The host lists extra actions
  (`actions: ['receive']`) and modules declare `orders:receive`.
