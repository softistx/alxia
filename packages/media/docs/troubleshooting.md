# Troubleshooting

Each entry is headed by what you see: a response, a thrown message or a
TypeScript error.

**Startup**

- [`TypeError: defineMediaKind(…): no signature is known for …`](#typeerror-definemediakind-no-signature-is-known-for-)
- [`TypeError: defineMediaKind(…): … is not an exact content type`](#typeerror-definemediakind--is-not-an-exact-content-type)
- [`TypeError: mediaRoutes(): the kind … is given twice`](#typeerror-mediaroutes-the-kind--is-given-twice)
- [`the plugin reads "viewer", which this app's context does not give`](#the-plugin-reads-viewer-which-this-apps-context-does-not-give)

**Uploads**

- [`415 unsupported_type` for a file that is the right type](#415-unsupported_type-for-a-file-that-is-the-right-type)
- [`413 too_large` for a file under the limit](#413-too_large-for-a-file-under-the-limit)
- [`400 empty_body`](#400-empty_body)
- [`400 size_mismatch` or `400 interrupted`](#400-size_mismatch-or-400-interrupted)
- [`429 throttled`](#429-throttled)
- [`503 unavailable` after a long upload](#503-unavailable-after-a-long-upload)

**Reads**

- [`404` for a file that exists](#404-for-a-file-that-exists)
- [Audio does not seek, or Safari will not play it](#audio-does-not-seek-or-safari-will-not-play-it)
- [The browser downloads a file instead of showing it](#the-browser-downloads-a-file-instead-of-showing-it)
- [A file is fetched again on every page load](#a-file-is-fetched-again-on-every-page-load)
- [`416` with `Content-Range: bytes */…`](#416-with-content-range-bytes-)

## Startup

### `TypeError: defineMediaKind(…): no signature is known for …`

The kind accepts a type whose first bytes this package cannot check, so it
could not refuse a file that lies about its type. Either accept only the
types it knows (PNG, JPEG, GIF, WebP, AVIF, PDF, MP3, Ogg, WAV, MP4, WebM), or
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

### `429 throttled`

The kind's `throttle` refused. `Retry-After` carries the seconds when it
returned a number. The permission was already checked, so only callers who may
upload spend the budget.

### `503 unavailable` after a long upload

The bucket did not answer within the deadline. The upload's deadline is idle
time, not total time: it starts over after each chunk, so it trips on a stall
(a bucket that stopped taking bytes, a client that stopped sending). Raise
`writeTimeoutMs` if the client is legitimately slow between chunks.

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

### A file is fetched again on every page load

Something overrides `Cache-Control`. The routes send `private, max-age=31536000,
immutable` (`public, …` for a public kind). A middleware that sets
`Cache-Control: no-store` on every response replaces it: exempt the media
prefix. A browser still revalidates on a hard reload; with the `ETag` that is a
`304` with no body.

### `416` with `Content-Range: bytes */…`

The client asked for bytes past the end (`bytes=5000-` on a 1000-byte file). The
header carries the size. Browsers recover by asking again from the start.
