# Roadmap

What `@alxia/media` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, will be in the
package's `CHANGELOG.md` once the first one is published.

## Now

Nothing under way: the first release is next.

## Next

Nothing planned beyond the first release.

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

Lands with the package's first release, 0.1.0.

- `defineMediaKind`: a kind of file, with its authorization, content types,
  size limit and throttle.
- `mediaRoutes`: `PUT`, `GET` (Range, ETag, 304) and optional `DELETE` over a
  private bucket, streamed both ways, with typed refusals.
- `@alxia/media/image`: `withImageRendition` makes the sizes of each uploaded
  picture at upload, served by the same routes; a kind's `renditions` option
  lets an app make renditions of its own.
- Opt-in hooks for tenant-scoped, cropped pictures: `crop` on `withImageRendition`,
  `keepOriginal: false`, `keyPrefix`, refusals of your own from the `authorize*`
  callbacks, refusal parameters and the `uploaded` response hook.
- `@alxia/react-router/media`: the same-site proxy, so a browser never talks
  to the API directly; the session's Bearer, the declared length checked
  before the API is called, a header deadline, and an allowlist of the
  response headers.
