---
'@softistx/alxia-clavix': minor
---

`clavixWebhooks` takes a `user.emailChanged` handler: the user's `sub` and the event time, verified, deduplicated and serialised per user like the other events. The delivery carries ids only; read the new address and `emailVerified` with `clavixMachine`'s `user({ id })`.
