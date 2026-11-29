---
'@softistx/alxia-redis': minor
---

Add `redisDpopReplayStore`, the shared single-use store of DPoP proofs for `@softistx/alxia-clavix`'s `dpop` option (`SET NX PX`, structurally typed, no dependency on clavix). `name` is required: it prefixes every key (under a handle's prefix, when it has one).
