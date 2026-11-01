---
'@alxia/tenancy': minor
---

`perOrganization` accepts `databases`, a cache made with `createTenantDatabases`: the store reuses it instead of creating its own, so an app, its workers and its tests share one set of connections. The cache belongs to the host, `store.close()` does not close it. `database`, `size` and `configure` are refused next to it (a `TypeError`).
