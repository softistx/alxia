---
'@alxia/media': minor
---

`MediaUploaded` gains `renditions`, one `{ size, contentType, width?, height? }` per stored size, so the `uploaded` hook knows the pixel size of each picture without parsing it. `MediaRendition` gains optional `width` and `height`, which `@alxia/media/image` sets on every square, `inside` and `full` size. `sizes` is unchanged.
