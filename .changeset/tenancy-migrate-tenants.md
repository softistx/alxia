---
'@alxia/tenancy': minor
---

`store.migrate()` sorts the migration lists by id and adds `store.migrateTenants(mode)`

The tenant and core migration lists are now sorted by id (by string order, `<`) across the registry's modules and the explicit `migrations` / `coreMigrations`, which are merged into the module lists instead of run after them. A pending migration of one module that sorts before an applied one of another is no longer refused by the runner. Behaviour change: an explicit migration whose id sorts before a module's now runs before it.

`migrateTenants(mode)` runs only the tenant databases (never the core): `apply` syncs each tenant (indexes) then migrates it, safe to re-run, and it returns one `{ tenant, database, ok, outcome | error }` per tenant, so a failing tenant does not stop the others. Fixes #826.
