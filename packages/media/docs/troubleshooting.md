# Troubleshooting

Each entry is headed by what you see: a response, a thrown message or a
TypeScript error.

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

**Uploads**

- [`415 unsupported_type` for a file that is the right type](#415-unsupported_type-for-a-file-that-is-the-right-type)
- [`413 too_large` for a file under the limit](#413-too_large-for-a-file-under-the-limit)
- [`400 empty_body`](#400-empty_body)
- [`400 size_mismatch` or `400 interrupted`](#400-size_mismatch-or-400-interrupted)
- [`408 stalled`](#408-stalled)
- [`429 throttled`](#429-throttled)
- [`503 unavailable` after a long upload](#503-unavailable-after-a-long-upload)

**Reads**

- [`404` for a file that exists](#404-for-a-file-that-exists)
- [Audio does not seek, or Safari will not play it](#audio-does-not-seek-or-safari-will-not-play-it)
- [The browser downloads a file instead of showing it](#the-browser-downloads-a-file-instead-of-showing-it)
- [A file is fetched again on every page load](#a-file-is-fetched-again-on-every-page-load)
- [`416` with `Content-Range: bytes */…`](#416-with-content-range-bytes-)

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
import { defineMediaKind } from '@alxia/media';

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
written elsewhere) still lists the types it serves.

### `TypeError: defineMediaKind(…): the size … is not a name`

A `sizes` entry becomes a URL segment and part of the bucket key
(`<kind>/<key>/<size>`), so it is lower-case words and digits joined by
hyphens: `thumb`, `256`, `w-640`; not `Thumb`, `w_640` or `../x`.

### `TypeError: defineMediaKind(…): give authorizeRead, or public: true`

A private kind has no `authorizeRead`. The types refuse it too, unless the
input was cast. Give the check, or say that anyone may read the files:

```ts
import { defineMediaKind } from '@alxia/media';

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
types it knows (PNG, JPEG, GIF, WebP, AVIF, PDF, MP3, Ogg, WAV, MP4 audio
(`audio/mp4`), MP4 video, WebM), or
take the risk for that kind:

```ts
import { defineMediaKind } from '@alxia/media';

export const exports_ = defineMediaKind({
	name: 'exports',
	accept: ['text/csv'],
	sniff: false, // the type is taken as declared
	maxBytes: 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
});
```

A file served with `nosniff` and `sandbox` CSP is still not interpreted by the
browser as anything but its stored type.

### `TypeError: defineMediaKind(…): … is not an exact content type`

`accept` lists exact types: `image/png`, not `image/*`, not
`image/png; charset=…`, not `IMAGE/PNG`. List each type.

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

### `503 unavailable` after a long upload

The bucket did not answer within the deadline. The upload's deadline is idle
time, not total time: it starts over after each chunk, so it trips on a
bucket that stopped taking bytes or answering. A client that stopped sending
is `408 stalled` instead. Check the bucket's health, and raise
`writeTimeoutMs` if it is legitimately slow.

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
prefix. A browser still revalidates on a hard reload; with the `ETag` that is a
`304` with no body.

### `416` with `Content-Range: bytes */…`

The client asked for bytes past the end (`bytes=5000-` on a 1000-byte file). The
header carries the size. Browsers recover by asking again from the start.
