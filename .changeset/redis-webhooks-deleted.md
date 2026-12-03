---
'@softistx/alxia-redis': patch
---

`redisWebhookStatusOrderStore` keeps a deletion marker (the latest instant a `Date` holds) over any later write, so a late status event of an erased user stays stale; no API change. Docs: `RedisTarget` takes Bun's client or a handle, not an object that spreads the client.
