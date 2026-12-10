---
"@softistx/alxia-clavix": minor
---

Add `pictureVersionOf(pictureUrl)` to `@softistx/alxia-clavix/picture`: a synchronous, dependency-free hash (32-bit FNV-1a, 1 to 10 decimal digits) of the identity provider's picture URL, `null` when there is no picture, to pass as the version of `accountPictureUrl`.
