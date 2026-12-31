# @softistx/alxia-media

> Released as `@alxia/media` up to 0.11.4; `@softistx/alxia-media` from 0.12.0.

## 0.13.1

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.13.0

### Minor Changes

- [#1240](https://github.com/softistx/alxia/pull/1240) [`c9c75e9`](https://github.com/softistx/alxia/commit/c9c75e9ada213ef32c6895b94de45eaba6c596a9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A kind takes `scan`: each upload is scanned for malware before its key is
  answered, by a scanner you give (any `MediaScanner`; `@softistx/scan` fits, and
  nothing depends on it). An infected upload is refused `422 infected` and removed.
  When the scanner cannot answer, the upload is refused `503 unavailable` or, with
  `onUnavailable: 'accept'`, stored as `scan: 'pending'`. A file it cannot look
  inside is accepted as `unscannable`, or refused with `onUnscannable: 'refuse'`.
  The answer of the upload carries `scan`, and `scanned` gets the outcome with the
  key. Two refusal codes are new, `infected` and `unscannable`. The `@softistx/s3`
  peer now also accepts `^0.14.0`.
  
  A virus scanner mostly finds known threats: keep serving untrusted files as
  downloads of a safe type.

## 0.12.5

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - With `enlarge: false`, a crop whose side is not a whole number of 1 or more (`?size=0`) is refused 400 `invalid_crop` instead of 422 `unprocessable`.
- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.12.4

### Patch Changes

- [#1202](https://github.com/softistx/alxia/pull/1202) [`93d80ef`](https://github.com/softistx/alxia/commit/93d80ef289ddf3e81fe131c4a73b357c4bb2d984) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@softistx/image` 0.8 is accepted as a peer, next to 0.5, 0.6 and 0.7.

## 0.12.3

### Patch Changes

- [#1144](https://github.com/softistx/alxia/pull/1144) [`ae418e5`](https://github.com/softistx/alxia/commit/ae418e58020cf13769f2025316f966a5b0896d34) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer ranges widen to the newest releases: `@softistx/janus-webhooks` 0.19 (clavix), `@softistx/image` 0.7 (media) and `@softistx/material` 4 (react-router's `/clavix/react`, optional), each next to the versions already accepted. `@softistx/alxia-create`'s templates move to Biome 2.6, `@softistx/graxia` 0.20, `@softistx/graxia-graphiql` 0.5 and `@softistx/openapi-codegen` 0.13.1, and its `PEER_RANGES` takes the material range.

## 0.12.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.12.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.12.0

### Minor Changes

- [#917](https://github.com/softistx/alxia/pull/917) [`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The packages move to the `@softistx` scope. Nothing else changes: same code, same API, same versions line.
  
  | Was                      | Is                                |
  | ------------------------ | --------------------------------- |
  | `@alxia/core`            | `@softistx/alxia`                 |
  | `@alxia/access`          | `@softistx/alxia-access`          |
  | `@alxia/cache`           | `@softistx/alxia-cache`           |
  | `@alxia/clavix`          | `@softistx/alxia-clavix`          |
  | `@alxia/compress`        | `@softistx/alxia-compress`        |
  | `@alxia/context-storage` | `@softistx/alxia-context-storage` |
  | `@alxia/cors`            | `@softistx/alxia-cors`            |
  | `@alxia/create`          | `@softistx/alxia-create`          |
  | `@alxia/di`              | `@softistx/alxia-di`              |
  | `@alxia/env`             | `@softistx/alxia-env`             |
  | `@alxia/events`          | `@softistx/alxia-events`          |
  | `@alxia/graphql`         | `@softistx/alxia-graphql`         |
  | `@alxia/i18n`            | `@softistx/alxia-i18n`            |
  | `@alxia/janus`           | `@softistx/alxia-janus`           |
  | `@alxia/jwt`             | `@softistx/alxia-jwt`             |
  | `@alxia/language`        | `@softistx/alxia-language`        |
  | `@alxia/logger`          | `@softistx/alxia-logger`          |
  | `@alxia/media`           | `@softistx/alxia-media`           |
  | `@alxia/modules`         | `@softistx/alxia-modules`         |
  | `@alxia/openapi`         | `@softistx/alxia-openapi`         |
  | `@alxia/proxy`           | `@softistx/alxia-proxy`           |
  | `@alxia/rate-limit`      | `@softistx/alxia-rate-limit`      |
  | `@alxia/react-router`    | `@softistx/alxia-react-router`    |
  | `@alxia/records`         | `@softistx/alxia-records`         |
  | `@alxia/redis`           | `@softistx/alxia-redis`           |
  | `@alxia/secure-headers`  | `@softistx/alxia-secure-headers`  |
  | `@alxia/telemetry`       | `@softistx/alxia-telemetry`       |
  | `@alxia/tenancy`         | `@softistx/alxia-tenancy`         |
  | `@alxia/zod`             | `@softistx/alxia-zod`             |
  
  To migrate, replace the dependencies in `package.json` and the imports in your code (`@alxia/core/testing` becomes `@softistx/alxia/testing`). The one-liner codemod is in `packages/core/docs/guide/migrating-from-alxia-scope.md`. `@softistx/alxia-graphql` now peers on `@softistx/graxia` `^0.15.0` and `@softistx/graxia-graphiql` `^0.3.0` (the renamed `@graxia/core` and `@graxia/graphiql`): move graxia in the same change. New projects from `bunx @softistx/alxia-create` get the new names. The old `@alxia/*` names are deprecated and receive no further releases.

### Patch Changes

- Updated dependencies [[`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89)]:
  - @softistx/alxia@0.28.0

## 0.11.4

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.11.3

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.11.2

### Patch Changes

- [#854](https://github.com/softistx/alxia/pull/854) [`073512c`](https://github.com/softistx/alxia/commit/073512c8563cea86eaffae730f94512a7a7c35db) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Move the `@softistx/*` peer ranges to versions published on npmjs (`i18n ^3.2.1`, `s3 ^0.13.1`, `janus` up to `<0.77.0`; the peers `image ^0.5.0 || ^0.6.0` and `telemetry ^0.3.0 || ^0.4.0` widen, with the devDependencies on `image 0.6.1` and `telemetry 0.4.x`); `@softistx/*` installs from npmjs with no scope entry or token.

## 0.11.1

### Patch Changes

- [#846](https://github.com/softistx/alxia/pull/846) [`f128b9b`](https://github.com/softistx/alxia/commit/f128b9bb6234818db4e1b7546df26139f4bdd81b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The `@softistx` peers are read from npm.softistx.com: the install instructions of the README and docs name the new registry and its `NPM_REGISTRY_TOKEN`.

## 0.11.0

### Minor Changes

- [#834](https://github.com/softistx/alxia/pull/834) [`2bc1d9d`](https://github.com/softistx/alxia/commit/2bc1d9d7973eaf6f9ff2d669fd5bd86386fc2d6e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `MediaUploaded` gains `renditions`, one `{ size, contentType, width?, height? }` per stored size, so the `uploaded` hook knows the pixel size of each picture without parsing it. `MediaRendition` gains optional `width` and `height`, which `@alxia/media/image` sets on every square, `inside` and `full` size. `sizes` is unchanged.

## 0.10.1

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.10.0

### Minor Changes

- [#796](https://github.com/softistx/alxia/pull/796) [`2a116a6`](https://github.com/softistx/alxia/commit/2a116a6c53764495b9fd472a67a81019f6f0b6ab) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A kind can declare `sizes` with no `renditions`, `accept: '*'` included: sizes the app writes itself, for example a worker making a thumbnail after the upload. `GET <kind>/<key>/<size>` serves the object at `mediaPlace(kind, prefix)(key, size)` with the original's `authorizeRead` and `cacheControl` and the stored object's `Content-Type` and `ETag`; a size not written yet is a 404, and deleting the original deletes its declared sizes. `renditions` on an `accept: '*'` kind is still refused, with a new message. On any kind, a size with no `renditions` is served as stored when its type is one the package shows inline (otherwise a download). Every default is unchanged (softistx/alxia#795).

## 0.9.0

### Minor Changes

- [#793](https://github.com/softistx/alxia/pull/793) [`bd9c56d`](https://github.com/softistx/alxia/commit/bd9c56de17fbcf1a9f8d85df88a4b02f8d7f3da6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A kind can mix pictures and documents. `keepOriginal` takes a list of accepted types (`['application/pdf']`) that keep their bytes while the others store only their renditions, with `renditionTypes` choosing the types `renditions` is made from. `attachment` (`true` or a list of types) forces `Content-Disposition: attachment` on a kind's files and sizes. `withImageRendition` takes `enlarge: false` (a size is made at the picture's own side when it is smaller, never enlarged) and `fit: 'inside'` (the whole picture inside the size's box instead of the centred square). Every default is unchanged (softistx/alxia#792).

## 0.8.0

### Minor Changes

- [#789](https://github.com/softistx/alxia/pull/789) [`7f0a071`](https://github.com/softistx/alxia/commit/7f0a0716f8aab826d6d2edac78451f5d5b7d485c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `withImageRendition({ full: { fit: 'inside', maxSide } })` adds a full-picture rendition besides (or instead of) the squares: the whole picture, aspect ratio kept, longer side at most `maxSide` (1 to 8192), never enlarged, EXIF rotation applied and every metadata stripped, served at `/<key>/full` in the rendition format. `sizes` is optional when `full` is set. New type `ImageFull`. The default (the centred square) is unchanged (softistx/alxia#788).

## 0.7.1

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.7.0

### Minor Changes

- [#762](https://github.com/softistx/alxia/pull/762) [`bed5376`](https://github.com/softistx/alxia/commit/bed53765dad55f4a6707050ddd9119c685019eb3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A kind can take any content type: `defineMediaKind({ accept: '*', … })`. A type with a known signature is still sniffed, any other is stored as declared (`application/octet-stream` when none is), and only the types the package can sniff (raster images, audio, video, PDF) and `text/plain` are served in the page, by exact name (SVG and `+xml` types are not); every other file is served as `application/octet-stream` with `Content-Disposition: attachment`.

- [#760](https://github.com/softistx/alxia/pull/760) [`283efe0`](https://github.com/softistx/alxia/commit/283efe08a80322bd88168bb779df0847868287c0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `defineMediaKind` takes a `quota(ctx, { declared, type })` hook. It is given the request's declared `Content-Length` (`undefined` when none) and the kind's context after the type and `maxBytes` checks and before a byte of the body is read, so an upload over a storage quota is refused (`false` is a 403, a `MediaDenial` its own code and status) with nothing stored. `MediaUploadIntent` is exported.

## 0.6.3

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.6.2

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.6.1

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.6.0

### Minor Changes

- [#659](https://github.com/softistx/alxia/pull/659) [`5904337`](https://github.com/softistx/alxia/commit/59043373ef4221dfecc19408c5535613002542bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `sniff` knows `video/quicktime` and `audio/aac` (softistx/alxia#658). `video/quicktime` is an ISO base media file whose `ftyp` brand is `qt  ` (an iPhone `.mov`); `audio/aac` is a raw ADTS stream (sync word `0xFFF`, layer bits `00`, which keeps MP3 frames out). A kind that lists either type now passes the `defineMediaKind` signature check and accepts real files with `sniff` on, instead of needing `sniff: 'known'` or `false`. A file whose first bytes are not those is refused 415 as for the other types.

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.5.0

### Minor Changes

- [#648](https://github.com/softistx/alxia/pull/648) [`0f4ae7f`](https://github.com/softistx/alxia/commit/0f4ae7ffa004a9061bc89355639cf86569a634e4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `withImageRendition({ keyExtension: true })` (softistx/alxia#646): the renditions are stored, read and deleted at `<prefix>/<kind>/<key>/<size>.<ext>` (`256.webp`, `256.png`), the extension being the rendition's format, so an app can adopt the package over a bucket that already keeps its renditions that way. The URL stays `/<key>/<size>` and the original's key is unchanged. Behaviour is unchanged unless it is set. `MediaRenditions` gains an optional `keyExtension` (a custom `renditions` can set `'webp'` itself); switching the option moves every rendition key, so objects stored the other way answer 404, and `mediaPlace(kind, prefix, extension)` takes the extension as a third argument.

## 0.4.0

### Minor Changes

- [#644](https://github.com/softistx/alxia/pull/644) [`0adb5ec`](https://github.com/softistx/alxia/commit/0adb5ece51ec047e3cd8930e455368272308d6cb) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `defineMediaKind({ cacheControl })` (softistx/alxia#639): a per-kind `Cache-Control` for the 200, 206 and 304 answers of that kind. Behaviour is unchanged unless it is set (`private, max-age=31536000, immutable`, `public, …` for a public kind). `'private, no-cache'` makes the browser revalidate on every use, so `authorizeRead` runs each time and the ETag answers a cheap 304, for per-user content a reader can lose access to. Refusals stay `no-store`. A value that is empty or spans several lines is a `TypeError` at declaration.

- [#641](https://github.com/softistx/alxia/pull/641) [`ae74f9c`](https://github.com/softistx/alxia/commit/ae74f9c29ee0e949856ede335abeb7bff98cbc17) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the `unauthenticated` refusal (401) to `MediaRefusalCode` and `MEDIA_REFUSAL_STATUS` (softistx/alxia#640). A guard that sees no viewer answers `{ code: 'unauthenticated' }` from `authorizeWrite`, `authorizeRead` or `authorizeDelete`; a `MediaDenial` may leave `status` out for a code the package has. Additive: `false` still answers 403 (404 for a read), and a code of your own still needs its `status`.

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
