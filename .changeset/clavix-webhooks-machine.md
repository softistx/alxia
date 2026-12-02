---
'@softistx/alxia-clavix': minor
---

Add `@softistx/alxia-clavix/webhooks`, a Standard Webhooks receiver for Clavix user events (`user.deleted`, `user.disabled`, `user.enabled`): signature check with one or two `whsec_` secrets, a bounded body, delivery de-duplication behind a `DedupeStore` port, and the rule that a `sub` which is only a linked, non-primary identity is skipped. Add `@softistx/alxia-clavix/machine`, a `client_credentials` client of Clavix's machine users API (invite, create, import, disable, delete, and `resolveByEmail`), with DPoP-bound tokens, a cached token and typed `ClavixMachineError`s. `@softistx/janus-webhooks` becomes an optional peer, needed by `/webhooks` only.
