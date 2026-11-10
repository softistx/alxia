---
'@alxia/redis': patch
---

The `@softistx/redis` peer accepts every release from 0.14 to 0.18 (softistx/alxia#449): `^0.14.0 || ^0.15.0 || ^0.16.0 || ^0.17.0 || ^0.18.0`, where it was `^0.14.0` alone and excluded the 0.17 and 0.18 releases. The development dependency moves to 0.18.0. Nothing changes in `@alxia/redis` itself. With `@softistx/redis` 0.15 and later, a client handed in unconnected connects in the background, so the app starts while Redis is down.
