---
'@alxia/media': minor
---

Add `@alxia/media`: media through the API. `defineMediaKind` declares a kind of file (authorization, content types, size limit, throttle), `mediaRoutes` mounts `PUT`, `GET` (Range, ETag, 304) and optional `DELETE` over a private `@softistx/s3` bucket, streaming both ways. Keys are returned, never URLs.
