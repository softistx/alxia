---
'@softistx/alxia-media': patch
---

With `enlarge: false`, a crop whose side is not a whole number of 1 or more (`?size=0`) is refused 400 `invalid_crop` instead of 422 `unprocessable`.
