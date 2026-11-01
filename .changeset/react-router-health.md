---
'@alxia/react-router': minor
---

`createServer({ health })` declares a liveness probe ahead of every middleware, the client's files and the pages: `health: '/health'` or `health: { path?, check?, timeout? }`. It is `@alxia/core`'s `health({ format: 'text', ready: false })`: `GET` answers `200` `ok` (`text/plain`), or `503` `unavailable` when the optional async `check` returns `false`, throws or outlasts `timeout` (1 000 ms); `undefined` counts as healthy. Always `cache-control: no-store`, no session, no cookie, no render. Requires `@alxia/core` with the new `format`, `ready` and `live` options.
