---
'@alxia/core': minor
---

Add `unchecked`, a schema that accepts any value, to declare a status in `responds()` without checking its body: `responds({ 200: Item, 400: unchecked })` ([#514](https://github.com/softistx/alxia/issues/514)).
