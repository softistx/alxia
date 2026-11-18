---
'@alxia/tenancy': patch
---

Fix the 0.7.0 reordering of explicit migration lists

0.7.0 sorted the explicit `migrations` / `coreMigrations` by id together with the modules' lists, which made the runner refuse a deployed list passed in an order that is not id order. Only the module-declared lists are sorted by id now; the explicit lists run after them in the order given, as in 0.6. Fixes #837.
