---
'@alxia/tenancy': minor
---

`perOrganization` stores gain `activate(id, actor)`, which marks a tenant that `prepare` left in `provisioning` as `active` through the registry the store holds, so the retry of a failed `provision` is `prepare(id)` then `activate(id, actor)` with no registry calls. An already `active` tenant is returned as it is; an unknown or `archived` tenant is a `TenancyError` `tenancy.errors.unknown-organization` (404).

`activate` is on `PerOrganizationStore` only: the `TenantStore` contract is unchanged, so custom implementations need nothing.
