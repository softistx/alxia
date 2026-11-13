---
'@alxia/media': minor
---

`defineMediaKind` takes a `quota(ctx, { declared, type })` hook. It is given the request's declared `Content-Length` (`undefined` when none) and the kind's context after the type and `maxBytes` checks and before a byte of the body is read, so an upload over a storage quota is refused (`false` is a 403, a `MediaDenial` its own code and status) with nothing stored. `MediaUploadIntent` is exported.
