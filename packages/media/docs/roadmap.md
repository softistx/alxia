# Roadmap

What `@alxia/media` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, will be in the
package's `CHANGELOG.md` once the first one is published.

## Now

- **Images.** An opt-in `@alxia/media/image` subpath: `withImageRendition`
  decodes each uploaded picture and stores its sizes as PNG squares (for a
  document that draws only PNG and JPEG) or WebP, made at upload and served
  by the same routes, each size with its own `ETag`. A kind's `renditions`
  option lets an app make renditions of its own. `@softistx/image` is the
  subpath's optional peer. Built, not released yet: it ships with the
  package's first release, and more of the effort is still to come.

## Next

- **A same-site proxy for a React Router app.** `@alxia/react-router/media`:
  the app's server forwards `/media` to the API with the viewer's session,
  refuses a declared length over the limit before it reaches the API, and
  passes `Range` and `If-None-Match` through, so a browser never talks to
  the API directly.

## Later

Nothing scheduled yet.

## Not planned

- **Presigned URLs and a public media hostname.** The point of the package is
  that the bucket stays private and the server answers.
- **Transcoding in the routes.** An upload is stored as it was sent, after the
  checks. Resizing belongs to the image subpath, opt-in.
- **URLs in responses.** The routes return keys; the page builds the path.

## Shipped

Nothing released yet.
