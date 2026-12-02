---
'@softistx/alxia-redis': minor
---

Add `redisWebhookDedupeStore` and `redisWebhookStatusOrderStore`, the shared stores of `@softistx/alxia-clavix/webhooks`: delivery de-duplication with an owned lease (claim, complete and release compare the owner's token in Lua) and the last applied `user.disabled` or `user.enabled` instant per user.
