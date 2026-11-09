# @alxia/media

## 0.2.0

### Minor Changes

- [#627](https://github.com/softistx/alxia/pull/627) [`40e1d35`](https://github.com/softistx/alxia/commit/40e1d35339e1c1e12993a9be90a0db95f64a8bb8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `sniff: 'known'` to `defineMediaKind`: the types with a known signature keep their first-bytes check and the other types in `accept` (docx, xlsx, ...) are taken as declared, so a kind mixing PDF and office files no longer has to drop the check for all.

## 0.1.0

### Minor Changes

- [#621](https://github.com/softistx/alxia/pull/621) [`49beb63`](https://github.com/softistx/alxia/commit/49beb633893b202b3caf778b8704ea4b94fd83bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/media/image`: `withImageRendition({ sizes, format })` makes PNG (or WebP) squares of each uploaded picture with the optional peer `@softistx/image`, stored at upload and served at `GET <prefix>/<kind>/<key>/<size>`. A kind's new `renditions` option (`{ types, make }`) stores what an upload is made into before the `PUT` answers; a picture that cannot be made into them is refused `422 unprocessable` and nothing stays stored.

- [#621](https://github.com/softistx/alxia/pull/621) [`49beb63`](https://github.com/softistx/alxia/commit/49beb633893b202b3caf778b8704ea4b94fd83bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/media`: media through the API. `defineMediaKind` declares a kind of file (authorization, content types, size limit, throttle), `mediaRoutes` mounts `PUT`, `GET` (Range, ETag, 304) and optional `DELETE` over a private `@softistx/s3` bucket, streaming both ways. Keys are returned, never URLs.
