---
'@alxia/media': minor
---

A kind can declare `sizes` with no `renditions`, `accept: '*'` included: sizes the app writes itself, for example a worker making a thumbnail after the upload. `GET <kind>/<key>/<size>` serves the object at `mediaPlace(kind, prefix)(key, size)` with the original's `authorizeRead` and `cacheControl` and the stored object's `Content-Type` and `ETag`; a size not written yet is a 404, and deleting the original deletes its declared sizes. `renditions` on an `accept: '*'` kind is still refused, with a new message. On any kind, a size with no `renditions` is served as stored when its type is one the package shows inline (otherwise a download). Every default is unchanged (softistx/alxia#795).
