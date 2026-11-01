---
'@alxia/core': patch
---

`use()` after `health()` no longer warns, in dev, that the middleware does not run on the probes: they are declared before it on purpose.
