---
"@softistx/alxia-create": minor
---

`--tenancy multi` for the `product` template (a flag, and a question when the template is asked too): the tenant is an organisation. The API takes an `organisationId` on every note operation, guards it first (a non-member and a missing organisation get the same refusal) and reads data through a `scoped()` helper, with specs for cross-tenant reads and writes by id. The UI addresses the tenant by id under `/organisations/:organisationId`, with a picker at `/organisations` and a creation form at `/organisations/new`, and the sidebar and phone drawer show the organisation switcher in place of the app's logo. The `single` output is unchanged.
