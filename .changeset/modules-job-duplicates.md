---
'@alxia/modules': patch
---

`jobsOf` throws a `ModuleGraphError` (`modules.duplicate-declaration`) when two modules produce the same qualified job name, such as `a.b` with job `c` and `a` with job `b.c`, instead of returning both under one name. `resolveModules` runs the check too, so the list fails at boot.
