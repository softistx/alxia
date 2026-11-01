---
'@alxia/tenancy': minor
---

`membershipOf(source)` builds a `Membership` for a spec from a plain function (sync or async) or a map from tenant id to answer, and reads `undefined` as "not a member". The `Membership` type is unchanged.
