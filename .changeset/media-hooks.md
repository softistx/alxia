---
'@alxia/media': minor
---

Opt-in hooks for tenant-scoped, cropped pictures (softistx/alxia#633). Behaviour is unchanged unless an option is set, except the types and the peer range below.

- `withImageRendition({ crop })`: `'query'` reads `?x=&y=&size=` from the upload, or a function of the request returns the square; a crop that does not fit is `400 invalid_crop`. Behind `@alxia/react-router/media`, forward `x`, `y` and `size` with `forwardQuery`.
- `defineMediaKind({ keepOriginal: false })`: only the renditions are stored, the upload (with its EXIF/GPS) is never written.
- `mediaRoutes({ keyPrefix })`: per-request folders (`tenants/<id>`) for writes, reads and deletes; `mediaPlace(kind, prefix)(key, size?)` gives the placed bucket key. A public kind whose prefix comes from a header or host must not be shared-cached.
- `authorizeWrite`, `authorizeRead` and `authorizeDelete` may answer a `MediaDenial` (`{ code, status, params? }`, e.g. `409 in_use`) instead of `false`.
- Refusals keep their parameters: `MediaRefusalDetails.params`, and `min` on `unprocessable` with `reason: 'dimensions'`.
- `mediaRoutes({ uploaded })`: shapes the body of a successful upload; the stored files are removed if it throws. `MediaRoutesOptions` is now generic in the context.
- `MediaFile` (given to `renditions.make`) carries the upload's `request`.
- PNG renditions are encoded by `@softistx/image` itself (no more WebP re-encode by `Bun.Image`), so `quality` with `format: 'png'` is now a `TypeError` at declaration (it is the WebP quality).

### Types

- `MediaRefusal.code` is `MediaRefusalCode | (string & {})` and `.status` is `number`, since an app's own denial has its own code and status. A `switch (refusal.code)` that was exhaustive over `MediaRefusalCode` needs a `default`; narrow with `code in MEDIA_REFUSAL_STATUS` where you need the known codes.
- `MediaKind.authorizeWrite`, `authorizeRead` and `authorizeDelete` return `MediaVerdict` (`boolean | MediaDenial`). Code that called them itself with `if (await kind.authorizeRead(ctx, key))` must now test `=== true`, because a denial object is truthy.

### Peer

- `@softistx/image` (optional) is now `^0.5.0`; it was `^0.3.1`. Upgrade it to use `@alxia/media/image`.
