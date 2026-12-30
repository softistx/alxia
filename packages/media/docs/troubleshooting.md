# Troubleshooting

Each entry is headed by what you see: a response, a thrown message or a
TypeScript error.

**Install**

- [`404 / no version matching, or 401 from npm.softistx.com`](#404--no-version-matching-or-401-from-npmsoftistxcom)

**Startup**

- [`TypeError: defineMediaKind(): the name … must be lower-case words and digits joined by hyphens, starting with a letter`](#typeerror-definemediakind-the-name--must-be-lower-case-words-and-digits-joined-by-hyphens-starting-with-a-letter)
- [`TypeError: defineMediaKind(…): maxBytes must be a whole number of bytes, 1 or more`](#typeerror-definemediakind-maxbytes-must-be-a-whole-number-of-bytes-1-or-more)
- [`TypeError: defineMediaKind(…): accept lists no content type`](#typeerror-definemediakind-accept-lists-no-content-type)
- [`TypeError: defineMediaKind(…): the size … is not a name`](#typeerror-definemediakind-the-size--is-not-a-name)
- [`TypeError: defineMediaKind(…): give authorizeRead, or public: true`](#typeerror-definemediakind-give-authorizeread-or-public-true)
- [`TypeError: defineMediaKind(…): no signature is known for …`](#typeerror-definemediakind-no-signature-is-known-for-)
- [`TypeError: defineMediaKind(…): … is not an exact content type`](#typeerror-definemediakind--is-not-an-exact-content-type)
- [`TypeError: mediaRoutes(): the kind … is given twice`](#typeerror-mediaroutes-the-kind--is-given-twice)
- [`TypeError: mediaRoutes(): prefix … must start with "/"`](#typeerror-mediaroutes-prefix--must-start-with-)
- [`the plugin reads "viewer", which this app's context does not give`](#the-plugin-reads-viewer-which-this-apps-context-does-not-give)
- [`TypeError: defineMediaKind(…): accept: '*' takes no renditions, …`](#typeerror-definemediakind-accept--takes-no-renditions-)
- [`TypeError: defineMediaKind(…): renditions needs sizes, the names of what it makes`](#typeerror-definemediakind-renditions-needs-sizes-the-names-of-what-it-makes)
- [`TypeError: defineMediaKind(…): renditions lists no content type`](#typeerror-definemediakind-renditions-lists-no-content-type)
- [`TypeError: defineMediaKind(…): renditions type … is not an exact content type`](#typeerror-definemediakind-renditions-type--is-not-an-exact-content-type)
- [`TypeError: defineMediaKind(…): cacheControl must be a non-empty Cache-Control value on one line`](#typeerror-definemediakind-cachecontrol-must-be-a-non-empty-cache-control-value-on-one-line)
- [`TypeError: defineMediaKind(…): keepOriginal: false needs renditions, or nothing would be stored`](#typeerror-definemediakind-keeporiginal-false-needs-renditions-or-nothing-would-be-stored)
- [`TypeError: @softistx/alxia-media: keyPrefix gave …`](#typeerror-softistxalxia-media-keyprefix-gave-)
- [One tenant sees another tenant's picture through a CDN](#one-tenant-sees-another-tenants-picture-through-a-cdn)
- [`TypeError: @softistx/alxia-media: an authorize callback answers true, false or { code, status }`](#typeerror-softistxalxia-media-an-authorize-callback-answers-true-false-or--code-status-)
- [`TypeError: withImageRendition(): quality is the WebP quality …`](#typeerror-withimagerendition-quality-is-the-webp-quality-)
- [`TypeError: withImageRendition(): crop must be "query" or a function of the request`](#typeerror-withimagerendition-crop-must-be-query-or-a-function-of-the-request)
- [`@softistx/image needs Bun 1.4.1 or later, where Bun.Image exists`](#softistximage-needs-bun-141-or-later-where-bunimage-exists)
- [`Error: @softistx/alxia-media/image needs @softistx/image, an optional peer that is not installed: bun add @softistx/image`](#error-softistxalxia-mediaimage-needs-softistximage-an-optional-peer-that-is-not-installed-bun-add-softistximage)
- [`error: Could not resolve: "@softistx/image". Maybe you need to "bun install"?`](#error-could-not-resolve-softistximage-maybe-you-need-to-bun-install)
- [`TypeError: withImageRendition(): format must be "png" or "webp", got …`](#typeerror-withimagerendition-format-must-be-png-or-webp-got-)
- [`TypeError: withImageRendition(): give sizes …, full …, or both`, and `full must be { fit: "inside", maxSide }`](#typeerror-withimagerendition-give-sizes--full--or-both-and-full-must-be--fit-inside-maxside-)
- [`TypeError: sizes must be unique, got […]`, or another option message from `withImageRendition`](#typeerror-sizes-must-be-unique-got--or-another-option-message-from-withimagerendition)

**Uploads**

- [`415 unsupported_type` for a file that is the right type](#415-unsupported_type-for-a-file-that-is-the-right-type)
- [`413 too_large` for a file under the limit](#413-too_large-for-a-file-under-the-limit)
- [`400 empty_body`](#400-empty_body)
- [`400 size_mismatch` or `400 interrupted`](#400-size_mismatch-or-400-interrupted)
- [`408 stalled`](#408-stalled)
- [`429 throttled`](#429-throttled)
- [A `quota` refusal](#a-quota-refusal)
- [`503 unavailable` after a long upload](#503-unavailable-after-a-long-upload)
- [`422 unprocessable`](#422-unprocessable)
- [`400 invalid_crop`](#400-invalid_crop)
- [`415 unsupported_type` for a GIF or a HEIC sent to an image kind](#415-unsupported_type-for-a-gif-or-a-heic-sent-to-an-image-kind)
- [`TypeError: <kind>: renditions made the size …, which sizes does not list`](#typeerror-kind-renditions-made-the-size--which-sizes-does-not-list)
- [`TypeError: <kind>: renditions made a …, which renditions.types does not list`](#typeerror-kind-renditions-made-a--which-renditionstypes-does-not-list)
- [`Error: @softistx/alxia-media: <kind>/<key> was gone right after its upload`](#error-softistxalxia-media-kindkey-was-gone-right-after-its-upload)

**Reads**

- [`404` for a file that exists](#404-for-a-file-that-exists)
- [Audio does not seek, or Safari will not play it](#audio-does-not-seek-or-safari-will-not-play-it)
- [The browser downloads a file instead of showing it](#the-browser-downloads-a-file-instead-of-showing-it)
- [A file is fetched again on every page load](#a-file-is-fetched-again-on-every-page-load)
- [`416` with `Content-Range: bytes */…`](#416-with-content-range-bytes-)
- [`404` at a size, for a picture uploaded before the size was added](#404-at-a-size-for-a-picture-uploaded-before-the-size-was-added)
- [`404` at a size the kind declares, for a file that exists](#404-at-a-size-the-kind-declares-for-a-file-that-exists)
- [`403 forbidden` on a `DELETE`](#403-forbidden-on-a-delete)
- [`404 not_found` on a `DELETE`](#404-not_found-on-a-delete)

## Install

### `404 / no version matching, or 401 from npm.softistx.com`

**When:** `bun add` or `bun install` of `@softistx/s3` or `@softistx/image`: against npmjs with a range older than the versions below (404 / no version matching), or through a leftover `@softistx` scope entry pointing at `npm.softistx.com` without its read token (401).

**Why:** `@softistx/s3` before 0.13.1 and `@softistx/image` before 0.6.1 were never published on npmjs, which is the only registry of `@softistx`. The 401 comes from `npm.softistx.com` itself, which apps no longer hold a token for.

**Fix:** drop the `@softistx` scope entry from `bunfig.toml` (or `.npmrc`) and bump to `@softistx/s3` `^0.13.1` and, for `@softistx/alxia-media/image`, `@softistx/image` `^0.6.1`.

## Startup

### `TypeError: defineMediaKind(): the name … must be lower-case words and digits joined by hyphens, starting with a letter`

The name is a URL segment and the bucket folder, so it is held to
`[a-z][a-z0-9]*(-[a-z0-9]+)*`: `avatars`, `question-files`, `v2-scans`. Not
`Avatars`, `question_files`, `2-scans` or `../x`. Rename the kind; for objects
already in a bucket, name it after their folder.

### `TypeError: defineMediaKind(…): maxBytes must be a whole number of bytes, 1 or more`

`maxBytes` is a safe integer, 1 or more: `10 * 1024 * 1024`, not `0`, `1.5`,
`Infinity` or a string read from the environment. Convert it first:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

export const scans = defineMediaKind({
	name: 'scans',
	accept: ['application/pdf'],
	maxBytes: Number.parseInt(process.env['SCAN_MAX_BYTES'] ?? '10485760', 10),
	authorizeWrite: () => true,
	authorizeRead: () => true,
});
```

### `TypeError: defineMediaKind(…): accept lists no content type`

`accept` is empty, so no upload could ever pass. List the exact types the kind
takes (`['image/png', 'image/jpeg']`). A kind that is only read (its files are
written elsewhere) still lists the types it serves. A kind that must store
any file (a file manager) declares `accept: '*'`.

### `TypeError: defineMediaKind(…): the size … is not a name`

A `sizes` entry becomes a URL segment and part of the bucket key
(`<kind>/<key>/<size>`), so it is lower-case words and digits joined by
hyphens: `thumb`, `256`, `w-640`; not `Thumb`, `w_640` or `../x`.

### `TypeError: defineMediaKind(…): give authorizeRead, or public: true`

A private kind has no `authorizeRead`. The types refuse it too, unless the
input was cast. Give the check, or say that anyone may read the files:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

export const logos = defineMediaKind({
	name: 'logos',
	accept: ['image/png'],
	maxBytes: 256 * 1024,
	authorizeWrite: () => true,
	public: true, // served `public`, readable cross-origin, with no check
});
```

### `TypeError: defineMediaKind(…): no signature is known for …`

The kind accepts a type whose first bytes this package cannot check, so it
could not refuse a file that lies about its type. Either accept only the
types it knows (PNG, JPEG, GIF, WebP, AVIF, PDF, MP3, AAC (`audio/aac`, raw ADTS), Ogg,
WAV, MP4 audio (`audio/mp4`), MP4 video, QuickTime (`video/quicktime`, an
iPhone `.mov`), WebM), or, when the kind mixes them with types it
does not know (docx, xlsx, CSV), set `sniff: 'known'`: the known types keep
their first-bytes check and the others are taken as declared. `sniff: false`
checks none:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

export const exports_ = defineMediaKind({
	name: 'exports',
	accept: ['text/csv'],
	sniff: false, // the type is taken as declared
	maxBytes: 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
});
```

A kind that mixes known and unknown types keeps the check for the known ones:

```ts
export const documents = defineMediaKind({
	name: 'documents',
	accept: ['application/pdf', 'text/csv'],
	sniff: 'known', // the PDF is checked, the CSV is taken as declared
	maxBytes: 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
});
```

A file served with `nosniff` and `sandbox` CSP is still not interpreted by the
browser as anything but its stored type.

### `TypeError: defineMediaKind(…): … is not an exact content type`

`accept` lists exact types: `image/png`, not `image/*`, not
`image/png; charset=…`, not `IMAGE/PNG`. List each type, or give
`accept: '*'` (the string alone, not `['*']` among others) to take any type.

### A file stored under `accept: '*'` downloads instead of showing

By design: only the types the package can sniff (raster images, audio, video, PDF) and
`text/plain` are shown in the page, by exact name; any other type, HTML, SVG
and every `+xml` type included, is served as
`application/octet-stream` with `Content-Disposition: attachment`.

### `TypeError: defineMediaKind(…): accept: '*' takes no renditions, …`

`renditions` make a size from the types they list, which a kind taking any type
cannot name. Keep `sizes` (names only) on the `accept: '*'` kind and write them
from your own worker at `mediaPlace(kind, prefix)(key, size)`; see the guide's
"Sizes your own worker writes". The old message, `accept: '*' takes no sizes or
renditions`, no longer appears: `sizes` alone are accepted.

### `404` at a size the kind declares, for a file that exists

With no `renditions`, nothing makes a size: the app writes it. It answers `404`
until your worker has stored the object at `mediaPlace(kind, prefix)(key,
size)` (same `prefix` as `keyPrefix`, no extension). Check the key in the
bucket.

### `TypeError: mediaRoutes(): the kind … is given twice`

Two kinds share a `name`, which is their URL segment and bucket folder. Rename
one.

### `TypeError: mediaRoutes(): prefix … must start with "/"`

The `prefix` option is a path on your origin: `/media`, `/api/files`, not
`media` or `https://cdn…`. A trailing `/` is dropped.

### `the plugin reads "viewer", which this app's context does not give`

The kinds' callbacks read `viewer` (`defineMediaKind<{ viewer: … }>`), and
nothing before `.plugin(mediaRoutes(…))` adds it. Mount the routes after the
middleware or `derive` that gives it. See
[core's troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/core/docs/troubleshooting.md).

### `TypeError: defineMediaKind(…): renditions needs sizes, the names of what it makes`

A kind was given `renditions` and no `sizes`. Each rendition is stored and
served under a size, so list them: `sizes: ['text']`. `withImageRendition`
gives both. A `sizes` written after the spread overrides the image's, which
leaves its renditions unmatched, so write none beside it.

### `TypeError: defineMediaKind(…): renditions lists no content type`

`renditions.types` is empty. List the exact types `make` returns:
`types: ['image/png']`.

### `TypeError: defineMediaKind(…): renditions type … is not an exact content type`

A `renditions.types` entry has a wildcard, parameters or upper case:
`image/*`, `text/plain; charset=utf-8`, `Image/PNG`. Give `image/png`,
`text/plain`.

### `TypeError: defineMediaKind(…): keepOriginal: false needs renditions, or nothing would be stored`

The kind says `keepOriginal: false` and has no `renditions`: the upload would
be stored nowhere.

**Fix:** add `...withImageRendition({ sizes: [...] })` (or your own
`renditions` and `sizes`), or drop `keepOriginal`. A `keepOriginal` list of
types needs `renditions` too.

### `TypeError: defineMediaKind(…): an upload of <type> would store nothing`

A kind with `keepOriginal: false` or a list of types accepts `<type>`, but it is
neither in the `keepOriginal` list nor in `renditionTypes`. **Fix:** add it to
one of them. Other declaration errors of the same options (`keepOriginal lists
<type>, which accept does not take`, `attachment must be a boolean or a list of
types`) name the option and the type to correct. `withImageRendition` throws a
`TypeError` for a `fit` other than `cover` or `inside`, a non-boolean `enlarge`,
and a `crop` with `fit: 'inside'`.

### `TypeError: defineMediaKind(…): cacheControl must be a non-empty Cache-Control value on one line`

The kind's `cacheControl` is empty, blank, or has a line break in it.

**Fix:** give one header value, for example `cacheControl: 'private, no-cache'`.

### `TypeError: defineMediaKind(…): renditions keyExtension must be lower-case letters and digits with no dot`

A custom `renditions` sets `keyExtension: '.webp'` (or `'WEBP'`).

**Fix:** write the extension alone: `keyExtension: 'webp'`.

### Reads of an existing `.../256.webp` object answer `404`

Rendition keys carry no extension by default (`<key>/256`).

**Fix:** declare `withImageRendition({ ..., keyExtension: true })` (see the
guide, "Keeping the file extension on rendition keys").

### `TypeError: @softistx/alxia-media: keyPrefix gave …`

The `keyPrefix` hook returned something other than folders of letters,
digits and `. _ = -` joined by `/` (`''` and `undefined` mean none). It is
thrown at the request, a `500`, and nothing is stored: a prefix is never
cleaned up, since changing it could place an object in another tenant's folder.

**Fix:** return `tenants/${id}` with an id you control, not user input as is;
to refuse a request with no tenant, throw `new MediaRefusal('forbidden')`.

### One tenant sees another tenant's picture through a CDN

A public kind is served `public, max-age=31536000, immutable`. A `keyPrefix`
that reads a header or the host is invisible to a shared cache, which keeps the
first tenant's answer under the URL. **Fix:** make the kind private, add
`Vary` on the header, or put the tenant in the URL.

### `TypeError: @softistx/alxia-media: an authorize callback answers true, false or { code, status }`

An `authorize*` callback returned an object whose `code` is not snake_case
(`in_use`, not `In Use`), or whose `status` is not a whole number from 400 to
599 (a `200` is not a refusal), or that left `status` out for a code of its own (only a code of the package, such as `unauthenticated`, has a status by default). It is a `500`.

**Fix:** return `{ code: 'in_use', status: 409 }`, or `false` for the default
refusal.

### `TypeError: withImageRendition(): quality is the WebP quality …`

`quality` was given with `format: 'png'` (the default format). A PNG is not lossy.

**Fix:** drop `quality`, or use `format: 'webp'`.

### `TypeError: withImageRendition(): crop must be "query" or a function of the request`

`crop` was given something else (`true`, an object).

**Fix:** `crop: 'query'`, or `crop: (request) => ({ x, y, size })`.

### `@softistx/image needs Bun 1.4.1 or later, where Bun.Image exists`

Thrown as a `TypeError` by `@softistx/image` when `withImageRendition` is
called on an older Bun, or on Node: the pictures are decoded and encoded by
`Bun.Image`, which Bun 1.4.1 added. Upgrade Bun (`bun upgrade`) and run the
server with it; in a Dockerfile, use an `oven/bun` image of 1.4.1 or later.

### `Error: @softistx/alxia-media/image needs @softistx/image, an optional peer that is not installed: bun add @softistx/image`

`@softistx/alxia-media/image` imports `@softistx/image` when it is itself imported, so
the app fails at startup, not at the first upload. Install the peer. It is public on
npmjs:

```sh
bun add @softistx/image
```

An app that imports only `@softistx/alxia-media` never needs it.

### `error: Could not resolve: "@softistx/image". Maybe you need to "bun install"?`

Bun's own message, from `bun build` bundling a server that imports
`@softistx/alxia-media/image` without the peer installed: the subpath imports it by a
literal specifier, so the bundler looks for it and puts it in the bundle.
Install it as in the entry above and build again.

### `TypeError: withImageRendition(): format must be "png" or "webp", got …`

`format` is the type each size is **stored** as: `'png'` (the default) or
`'webp'`, nothing else. It does not limit what may be uploaded, which is the
kind's `accept`.

### `TypeError: withImageRendition(): give sizes …, full …, or both`, and `full must be { fit: "inside", maxSide }`

`withImageRendition` needs at least one rendition: `sizes` (the squares), `full`
(the whole picture) or both. `full` is exactly `{ fit: 'inside', maxSide }`,
with `maxSide` a whole number of 1 to 8192; `'inside'` is the only fit.

```ts
withImageRendition({ full: { fit: 'inside', maxSide: 1600 } }); // /<key>/full
```

### `TypeError: sizes must be unique, got […]`, or another option message from `withImageRendition`

`withImageRendition` hands `sizes`, `minSide`, `maxPixels`, `quality` and
`concurrency` to `@softistx/image`'s `defineImageSet`, which checks them where
the kind is declared: `sizes must be a non-empty array of whole numbers` (when `full` is not set),
`sizes[] must be a whole number of 1 to 4096, got …`, `quality must be a
whole number of 1 to 100, got …`. `sizes` are pixels (`[256, 64]`), not names.
Each message is explained in `@softistx/image`'s troubleshooting page.

## Uploads

### `415 unsupported_type` for a file that is the right type

Three causes. The request's `Content-Type` is not in `accept` (the body of the
refusal lists `accept`). The header is missing: send the file's type, which
`fetch` does for a `File` body but not for a `Blob` built without one. Or the
first bytes are not that type's: a file renamed `.png` that is a JPEG, or a PNG
sent as `application/pdf`. The check reads the bytes, not the name.

### `413 too_large` for a file under the limit

`limit` in the body is the kind's `maxBytes`, counted on the bytes of the
**body**. Send the raw file as the body: a `multipart/form-data` body is larger
than the file (boundaries) and its type is not the file's. The routes take a
raw body.

A body with no `Content-Length` (chunked) is read up to `maxBytes` and refused
as soon as it outgrows it.

### `400 empty_body`

The body has no bytes. A `fetch` with `body: undefined`, or a zero-length file.

### `400 size_mismatch` or `400 interrupted`

`size_mismatch`: the body had a different number of bytes than its
`Content-Length`, or the header is not a number. `interrupted`: the client went
away, or the stream failed, part-way. Nothing is stored in either case; retry
the upload. If a proxy rewrites the body (compression, chunking) without
fixing the header, stream it through unchanged.

### `408 stalled`

The client sent nothing for `writeTimeoutMs` (60 s by default) in the middle of
its body: a dropped connection the server did not see close, a proxy that
buffers and stops, a tab put to sleep. The reader is cancelled and nothing is
stored; retry the upload. The deadline is idle time and starts over at each
chunk, so a slow upload that keeps moving is never cut. Raise `writeTimeoutMs`
for clients that legitimately pause longer.

### `429 throttled`

The kind's `throttle` refused. `Retry-After` carries the seconds when it
returned a number. The permission was already checked, so only callers who may
upload spend the budget.

### A `quota` refusal

The kind's `quota` refused: `403 forbidden` for `false`, or the code and status
of the `MediaDenial` it answered (`402 quota_exceeded`, say). It runs after the
`415` and `413` checks, so a wrong type or a file over `maxBytes` never reaches
it, and before the body is read. Its `declared` is `undefined` for a chunked
upload with no `Content-Length`: decide there whether to count `maxBytes` or to
refuse. A `quota` that throws is a `500`, and stores nothing.

### `503 unavailable` after a long upload

The bucket did not answer within the deadline. The upload's deadline is idle
time, not total time: it starts over after each chunk, so it trips on a
bucket that stopped taking bytes or answering. A client that stopped sending
is `408 stalled` instead. Check the bucket's health, and raise
`writeTimeoutMs` if it is legitimately slow.

### `422 unprocessable`

The kind's `renditions` could not be made, and nothing was stored. With
`withImageRendition`, `reason` in the body says why:

- `decode`: the first bytes are a PNG, JPEG or WebP and the rest is damaged
  or cut short. Send the whole file;
- `dimensions` (with `min` in the body, the smallest side in pixels): the short side is under `minSide`, the largest size by
  default, since nothing is enlarged. Ask for a larger picture, or pass a
  smaller `minSide`;
- `pixels`: the picture claims more than `maxPixels` (25 000 000 by default).

A `make` of your own throws `new MediaRefusal('unprocessable', { reason })`
with its own reasons.

### `422 infected`

The kind's `scan` found a threat, and nothing is left in the bucket. The body is
`{ error: 'infected' }`: the signature is only given to `scanned` (status
`infected`) and to the refusal's `cause`. A false positive is the scanner's to
settle (its signature database, an allow list there); this package has no
override.

### `422 unscannable`

The scanner could not look inside, and the kind has `onUnscannable: 'refuse'`.
`reason` is `encrypted` (send the file without a password), `limits` (too deeply
nested or too large once unpacked) or `too-large` (over the scanner's stream
limit: raise it, or lower `maxBytes` under it). Nothing is stored.

### `503 unavailable` with a `Retry-After`, from a kind with `scan`

The scanner did not answer: it could not be opened, it broke, or one wait passed
`scan.timeoutMs` (120 s). The refusal's `cause` holds what it failed with. Nothing
is stored; retry later. Check the scanner is up and reachable. To store uploads
meanwhile and scan them later, set `onUnavailable: 'accept'`.

### `TypeError: @softistx/alxia-media: scan.onUnavailable answers 'refuse' or 'accept'`

The upload's `500`: your `onUnavailable` function answered something else
(often nothing, a branch with no `return`). Nothing is stored.

### `TypeError: defineMediaKind(…): scan.…`

Raised where the kind is declared: `scan.scanner must have an open method` (pass
the scanner, not the function that makes it), `scan.onUnavailable must be
'refuse', 'accept' or a function`, `scan.onUnscannable must be 'refuse' or
'accept'`, `scan.timeoutMs must be a whole number of milliseconds, 1 to
2147483647`, `scan.retryAfter must be a whole number of seconds, 1 or more`, or
`scan.scanned must be a function`.

### `400 invalid_crop`

The kind's `withImageRendition` has `crop` and the crop the request asked for
is refused, and nothing was stored. With `crop: 'query'` the upload's
`?x=&y=&size=` must be all three present, whole numbers (`x` and `y` 0 or more, `size` 1 or more), with
`x + size` and `y + size` inside the picture **as a person sees it** (after
EXIF rotation, so a portrait photo from a phone has its width and height
swapped against the stored pixels). A crop function that returns `NaN`
or a fraction is refused the same way.

**Fix:** send three integers that fit; read the picture's displayed size
before cropping; send none of the three for the centred default.

### `415 unsupported_type` for a GIF or a HEIC sent to an image kind

The upload passed `accept` and the sniff, then `@softistx/image` could not
decode its format: a GIF, an AVIF, or a HEIC on Linux. It decodes PNG, JPEG
and WebP everywhere. Keep the kind's `accept` to those three.

### `TypeError: <kind>: renditions made the size …, which sizes does not list`

The upload answers `500`: a `make` of your own returned a size the kind does
not list, and the file was removed. Return only the kind's `sizes`, or add the
size to them.

### `TypeError: <kind>: renditions made a …, which renditions.types does not list`

The same, for the type: `make` returned a `contentType` that is not in
`renditions.types`. Add it, so a read serves it as that type.

### `Error: @softistx/alxia-media: <kind>/<key> was gone right after its upload`

The upload's `500`: the file was stored, then the bucket did not have it when
it was read back for its renditions. Something else deletes in that folder
(a lifecycle rule, a sweep of unreferenced keys run during the upload): spare
keys younger than a few minutes.

## Reads

### `404` for a file that exists

A refused reader and a missing file answer the same `404` on purpose. Check, in
this order: the key is the UUID the upload answered (the whole key, lower case,
no extension); `authorizeRead` returns `true` for this caller (log inside it);
the object is at `<kind>/<key>` in the bucket the routes were given; the
`prefix` the page uses is the one the routes were mounted at.

### Audio does not seek, or Safari will not play it

The response must be `206` with `Accept-Ranges: bytes`. The routes do that. A
proxy or page server in front of them usually drops `Range` or buffers the body;
forward `Range` and the `206` status unchanged. See the guide's
[proxy section](guide.md#behind-a-proxy-or-another-server).

### The browser downloads a file instead of showing it

A stored type the kind does not accept is served as
`application/octet-stream` with `Content-Disposition: attachment`. The object
was stored with another `Content-Type` (or none, in a kind with several types).
Re-upload it through `PUT`, or put it with the right type.

A PDF that Chromium shows as a blank page or downloads, where Firefox and
Safari show it, is the `Content-Security-Policy: sandbox` every file is sent
with: Chromium's PDF viewer may not render a sandboxed document. Keep the
header; see the guide's [PDF section](guide.md#pdfs-and-the-sandbox-policy).

### A file is fetched again on every page load

Something overrides `Cache-Control`. The routes send `private, max-age=31536000,
immutable` (`public, …` for a public kind). A middleware that sets
`Cache-Control: no-store` on every response replaces it: exempt the media
prefix. A kind that must not be cached for a year sets `cacheControl` (for
example `'private, no-cache'`, see the guide's caching section). A browser still revalidates on a hard reload; with the `ETag` that is a
`304` with no body.

### `416` with `Content-Range: bytes */…`

The client asked for bytes past the end (`bytes=5000-` on a 1000-byte file). The
header carries the size. Browsers recover by asking again from the start.

### `404` at a size, for a picture uploaded before the size was added

Renditions are made at upload. A size added to `withImageRendition` later
exists only for pictures uploaded after; an older key answers `404` at it,
with the other sizes still served. Make the missing renditions once, in a
script over the existing keys: open the original at `mediaObjectKey(kind,
key)` (with a `keyPrefix`, `mediaPlace(kind, prefix)(key)`), pass its bytes to the kind's `renditions.make({ key, contentType,
bytes })`, and `bucket.put` each rendition it returns at
`mediaObjectKey(kind, key, rendition.size)`, or, with a prefix or a `keyExtension`,
`mediaPlace(kind, prefix, kind.renditions?.keyExtension)(key, rendition.size)`, with its `contentType`. Or ask
for the picture again.

### `409 in_use` (or another code of your own) on a `DELETE`

`authorizeDelete` answered `{ code, status }` instead of a boolean. That is
the app's own refusal, answered with that status and `Cache-Control:
no-store`, and nothing is removed. `params` are in the body beside `error`.
The same holds for `authorizeWrite` and `authorizeRead`.

**Fix:** resolve what the callback says (here, remove the records that still
carry the key, then delete again).

### `403 forbidden` on a `DELETE`

`authorizeDelete(ctx, key)` returned `false` for this caller and this key. A
kind without `authorizeDelete` has no `DELETE` route at all: that is a `404`
(see below).

**Fix:** log inside `authorizeDelete(ctx, key)`; check the context it reads is
built before `mediaRoutes` is mounted.

### `404 not_found` on a `DELETE`

The route is not there: the kind declares no `authorizeDelete`, so `DELETE
<prefix>/<kind>/<key>` is not mounted for it, or the key is not a lower-case
UUID, or the `prefix` differs from the one the routes were mounted at. A
`DELETE` of a well-formed key whose object is already gone is not an error: it
answers `204`.

**Fix:** add `authorizeDelete` to the kind; send the key the upload answered.
