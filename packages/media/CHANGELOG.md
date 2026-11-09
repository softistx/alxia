# @alxia/media

## 0.3.0

### Minor Changes

- [#634](https://github.com/softistx/alxia/pull/634) [`ba8e7ca`](https://github.com/softistx/alxia/commit/ba8e7ca65a4431d7b532dccf88656d7a9b1238bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Opt-in hooks for tenant-scoped, cropped pictures (softistx/alxia#633). Behaviour is unchanged unless an option is set, except the types and the peer range below.
  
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

## 0.2.0

### Minor Changes

- [#627](https://github.com/softistx/alxia/pull/627) [`40e1d35`](https://github.com/softistx/alxia/commit/40e1d35339e1c1e12993a9be90a0db95f64a8bb8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `sniff: 'known'` to `defineMediaKind`: the types with a known signature keep their first-bytes check and the other types in `accept` (docx, xlsx, ...) are taken as declared, so a kind mixing PDF and office files no longer has to drop the check for all.

## 0.1.0

### Minor Changes

- [#621](https://github.com/softistx/alxia/pull/621) [`49beb63`](https://github.com/softistx/alxia/commit/49beb633893b202b3caf778b8704ea4b94fd83bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/media/image`: `withImageRendition({ sizes, format })` makes PNG (or WebP) squares of each uploaded picture with the optional peer `@softistx/image`, stored at upload and served at `GET <prefix>/<kind>/<key>/<size>`. A kind's new `renditions` option (`{ types, make }`) stores what an upload is made into before the `PUT` answers; a picture that cannot be made into them is refused `422 unprocessable` and nothing stays stored.

- [#621](https://github.com/softistx/alxia/pull/621) [`49beb63`](https://github.com/softistx/alxia/commit/49beb633893b202b3caf778b8704ea4b94fd83bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/media`: media through the API. `defineMediaKind` declares a kind of file (authorization, content types, size limit, throttle), `mediaRoutes` mounts `PUT`, `GET` (Range, ETag, 304) and optional `DELETE` over a private `@softistx/s3` bucket, streaming both ways. Keys are returned, never URLs.
