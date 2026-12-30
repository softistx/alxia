---
'@softistx/alxia-redis': minor
---

`redisDpopReplayStore` takes `timeoutMs` (1000 by default): `claim` rejects when Redis has not answered in time, so a stalled Redis refuses the request instead of hanging it.
