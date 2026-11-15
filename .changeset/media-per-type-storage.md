---
'@alxia/media': minor
---

A kind can mix pictures and documents. `keepOriginal` takes a list of accepted types (`['application/pdf']`) that keep their bytes while the others store only their renditions, with `renditionTypes` choosing the types `renditions` is made from. `attachment` (`true` or a list of types) forces `Content-Disposition: attachment` on a kind's files and sizes. `withImageRendition` takes `enlarge: false` (a size is made at the picture's own side when it is smaller, never enlarged) and `fit: 'inside'` (the whole picture inside the size's box instead of the centred square). Every default is unchanged (softistx/alxia#792).
