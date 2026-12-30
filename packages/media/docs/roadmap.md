# Roadmap

What `@softistx/alxia-media` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, will be in the
package's `CHANGELOG.md`.

## Now

The opt-in hooks for tenant-scoped, cropped pictures (softistx/alxia#633) are
merged for the next minor, 0.3.0; see Shipped, Unreleased.

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-media` (it was `@alxia/media`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

Reading a stored rendition in another format (`?format=png`) for the kinds that
declare it.

## Later

Nothing scheduled yet.

## Not planned

- **Presigned URLs and a public media hostname.** The point of the package is
  that the bucket stays private and the server answers.
- **Transcoding in the routes.** An upload is stored as it was sent, after the
  checks. Resizing belongs to the image subpath, opt-in.
- **URLs in responses.** The routes return keys; the page builds the path.

## Shipped

### Unreleased

- `scan` on a kind: each upload is scanned for malware, by a scanner you give
  (`@softistx/scan` fits), before its key is answered (softistx/alxia#1239).
  `@softistx/s3` 0.14 is accepted as a peer.

- Per-type storage in one kind: `keepOriginal: [types]`, `renditionTypes`, `attachment`
  (forced `Content-Disposition: attachment`), and `withImageRendition`'s
  `enlarge: false` and `fit: 'inside'` (softistx/alxia#792).
- `withImageRendition({ full: { fit: 'inside', maxSide } })`: the whole picture, aspect
  ratio kept, never enlarged, metadata stripped, besides the squares
  (softistx/alxia#788).

### 0.7.0

- `quota(ctx, { declared, type })` on a kind: refuse an upload over a storage
  quota from its declared `Content-Length`, before the body is read
  (softistx/alxia#757).
- `accept: '*'`: a kind that stores any content type (known signatures sniffed,
  the rest as declared), with only the sniffable types and `text/plain` shown
  in the page and every other file a download (softistx/alxia#756).

### 0.3.0

- Opt-in hooks for tenant-scoped, cropped pictures: `crop` on `withImageRendition`,
  `keepOriginal: false`, `keyPrefix`, refusals of your own from the `authorize*`
  callbacks, refusal parameters and the `uploaded` response hook.
- `@softistx/image` peer range is `^0.5.0` (now `^0.5.0 || ^0.6.0`); PNG renditions are encoded by it directly.

### 0.2.0

Published as 0.2.0.

- `defineMediaKind`: a kind of file, with its authorization, content types,
  size limit and throttle.
- `mediaRoutes`: `PUT`, `GET` (Range, ETag, 304) and optional `DELETE` over a
  private bucket, streamed both ways, with typed refusals.
- `@alxia/media/image`: `withImageRendition` makes the sizes of each uploaded
  picture at upload, served by the same routes; a kind's `renditions` option
  lets an app make renditions of its own.
- `@alxia/react-router/media`: the same-site proxy, so a browser never talks
  to the API directly; the session's Bearer, the declared length checked
  before the API is called, a header deadline, and an allowlist of the
  response headers.
