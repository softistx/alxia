---
'@alxia/media': minor
---

`withImageRendition({ full: { fit: 'inside', maxSide } })` adds a full-picture rendition besides (or instead of) the squares: the whole picture, aspect ratio kept, longer side at most `maxSide` (1 to 8192), never enlarged, EXIF rotation applied and every metadata stripped, served at `/<key>/full` in the rendition format. `sizes` is optional when `full` is set. New type `ImageFull`. The default (the centred square) is unchanged (softistx/alxia#788).
