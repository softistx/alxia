---
'@alxia/media': minor
---

Add `@alxia/media/image`: `withImageRendition({ sizes, format })` makes PNG (or WebP) squares of each uploaded picture with the optional peer `@softistx/image`, stored at upload and served at `GET <prefix>/<kind>/<key>/<size>`. A kind's new `renditions` option (`{ types, make }`) stores what an upload is made into before the `PUT` answers; a picture that cannot be made into them is refused `422 unprocessable` and nothing stays stored.
