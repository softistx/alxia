# Roadmap

What `@softistx/alxia-modules` gives an app, and what is coming. This page is a
direction, not a commitment.

## Now

- **The first release.** Module manifests, an ordered and checked registry,
  readers for the host, collection access typed per module, and a boundary
  test.
- **Access.** `@softistx/alxia-access` builds its role catalogue from the permissions
  and default grants modules declare.
- **Events.** `@softistx/alxia-events` checks `emits` and subscribers against the
  registry at boot.
- **Tenancy.** `@softistx/alxia-tenancy`'s `forModule` hands a module its
  `ModuleMongo` and `ModuleCoreMongo` handles from a request's scope, split
  between the tenant and the core database.

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-modules` (it was `@alxia/modules`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Later

Nothing scheduled yet.

## Not planned

- **A database driver, a GraphQL server or a job queue.** The host brings
  them; the package only reads what modules declare.
- **A runtime dependency.** Its only peer is `typescript`.

## Shipped

Nothing published yet.
