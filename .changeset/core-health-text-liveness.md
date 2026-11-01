---
'@alxia/core': minor
---

`health()` takes `format: 'text'` (answers `ok` / `unavailable` as `text/plain`), `ready: false` (mounts liveness alone, without `/ready`) and `live` (a check the liveness probe runs within `timeout`: 503 `{ status: 'down' }` when it fails). `LivenessFailure` is exported.
