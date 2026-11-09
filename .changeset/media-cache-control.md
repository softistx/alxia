---
'@alxia/media': minor
---

`defineMediaKind({ cacheControl })` (softistx/alxia#639): a per-kind `Cache-Control` for the 200, 206 and 304 answers of that kind. Behaviour is unchanged unless it is set (`private, max-age=31536000, immutable`, `public, …` for a public kind). `'private, no-cache'` makes the browser revalidate on every use, so `authorizeRead` runs each time and the ETag answers a cheap 304, for per-user content a reader can lose access to. Refusals stay `no-store`. A value that is empty or spans several lines is a `TypeError` at declaration.
