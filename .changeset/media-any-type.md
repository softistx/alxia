---
'@alxia/media': minor
---

A kind can take any content type: `defineMediaKind({ accept: '*', … })`. A type with a known signature is still sniffed, any other is stored as declared (`application/octet-stream` when none is), and only the types the package can sniff (raster images, audio, video, PDF) and `text/plain` are served in the page, by exact name (SVG and `+xml` types are not); every other file is served as `application/octet-stream` with `Content-Disposition: attachment`.
