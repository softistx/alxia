---
'@alxia/media': minor
---

Opt-in hooks for tenant-scoped, cropped pictures (softistx/alxia#633); every default is unchanged:

- `withImageRendition({ crop })`: `'query'` reads `?x=&y=&size=` from the upload, or a function of the request returns the square; a crop that does not fit is `400 invalid_crop`. `MediaFile` now carries the upload's `request`.
- `defineMediaKind({ keepOriginal: false })`: only the renditions are stored, the upload (with its EXIF/GPS) is never written.
- `mediaRoutes({ keyPrefix })`: per-request folders (`tenants/<id>`) for writes, reads and deletes.
- `authorizeWrite`, `authorizeRead` and `authorizeDelete` may answer a `MediaDenial` (`{ code, status, params? }`, e.g. `409 in_use`) instead of `false`.
- Refusals keep their parameters: `MediaRefusalDetails.params`, and `min` on `unprocessable` with `reason: 'dimensions'`.
- `mediaRoutes({ uploaded })`: shapes the body of a successful upload; the stored files are removed if it throws.
- The optional `@softistx/image` peer range is `^0.3.1 || ^0.4.0 || ^0.5.0`.
