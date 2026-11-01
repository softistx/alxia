---
'@alxia/tenancy': minor
---

`eachTenant(fn, { onError: 'collect' })` visits every tenant and resolves with one `{ tenant, ok: true, value } | { tenant, ok: false, error }` each, so a job sweep goes on when one tenant's database cannot be opened or `fn` throws. The default still rejects on the first failure and returns `R[]`. New types `TenantResult` and `EachTenant`.

A custom `TenantStore` implementation must now provide the `EachTenant` overloads, including `'collect'`.
