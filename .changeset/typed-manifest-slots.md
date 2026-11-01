---
"@alxia/modules": minor
---

Typed manifest slots: a host registers `migration`, `collection`, `scope` and `duration` once on `Register`, and `migrationsOf`, `coreMigrationsOf`, `collectionsOf`, `coreCollectionsOf` and `jobsOf` return those types (a job's `run` scope and `backoff.base` too). Unregistered slots stay `unknown`, `never` and `string`. Adds the `SlotOf` and `JobScope` types.
