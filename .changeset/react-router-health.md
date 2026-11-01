---
'@alxia/react-router': minor
---

`createServer({ health })` declares a health probe ahead of every middleware, the client's files and the pages: `health: '/health'` or `health: { path?, check? }`. `GET` answers `200` `ok` (`text/plain`), or `503` `unavailable` when the optional async `check` returns `false` or throws, always `cache-control: no-store`, with no session, no cookie and no render.
