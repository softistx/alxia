---
"@softistx/alxia-create": minor
---

A template is now an ordered list of source directories (base, layers, host wiring); a later source replaces an earlier file only when its `overrides.json` declares it, and any other collision is an error. Every `package.json` a template stores is resolved and bumped, not only the root one. `@softistx/alxia-clavix`, `@softistx/alxia-redis` and `@softistx/alxia-tenancy` join the packages written at this release's ranges, and `@softistx/material` and `jose` join the peer ranges. The four templates write the same files as before.
