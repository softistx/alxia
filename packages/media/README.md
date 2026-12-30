# @softistx/alxia-media

> Moved from `@alxia/media`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

Media through the API, for [alxia](https://www.npmjs.com/package/@softistx/alxia):
the browser asks your server for a file and your server streams it from a
**private bucket**. No presigned URL, no public bucket hostname, no CORS rule
on the storage. You declare *kinds* of file (who may read, who may write, which
types, how big, how often) and mount the routes once.

- `defineMediaKind`: per kind, the authorization, the content types, the size
  limit, the throttle and, opt-in, a [virus scan](#scanning-uploads);
- `mediaRoutes`: `PUT` (a streamed body in, a **key** out), `GET` (Range,
  ETag and 304), optional `DELETE`;
- key validation, typed refusals, and the response headers a private file
  needs;
- `@softistx/alxia-media/image`, opt-in: `withImageRendition` makes PNG (or WebP)
  squares of each uploaded picture, served at `/media/<kind>/<key>/<size>`.

Keys are returned, never URLs: your records keep the key, and a page builds
`/media/<kind>/<key>` on its own origin.

```sh
bun add @softistx/alxia-media @softistx/alxia @softistx/s3
bun add -d typescript
```

`@softistx/s3` is a peer: it is the bucket (`open` for streamed reads with
`Range`, `put` with a declared size for streamed writes). `@softistx/image`
is an **optional** peer (`^0.5.0 || ^0.6.0`), needed only for `@softistx/alxia-media/image`
(`bun add @softistx/image`, on **Bun 1.4.1 or later**, where `Bun.Image`
exists); `@softistx/alxia-media` alone never loads it.

`@softistx/s3` and `@softistx/image` are public on npmjs: no scope entry or token is needed.

## Usage

```ts
import { alxia } from '@softistx/alxia';
import { defineMediaKind, mediaRoutes } from '@softistx/alxia-media';
import { bindBucket, defineBucket } from '@softistx/s3';

const bucket = bindBucket(
	defineBucket({ bucket: 'media', key: (p: { key: string }) => p.key }),
	{ accessKeyId: 'id', secretAccessKey: 'secret', endpoint: 'http://s3:9000' },
);

interface Viewer {
	readonly viewer: { id: string; canUpload: boolean } | null;
}

const documents = defineMediaKind<Viewer>({
	name: 'documents',
	accept: ['application/pdf', 'image/png', 'image/jpeg'],
	maxBytes: 10 * 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer?.canUpload === true,
	authorizeRead: ({ viewer }) => viewer !== null,
});

const app = alxia()
	.derive(({ request }) => ({ viewer: readViewer(request) })) // your authentication
	.plugin(mediaRoutes([documents], { bucket }));

declare function readViewer(request: Request): Viewer['viewer'];
```

```ts no-check
// PUT /media/documents   (Content-Type: application/pdf, the file as the body)
// 200 { "key": "0f8fad5b-d9cb-469f-a165-70867728950e", "contentType": "application/pdf", "size": 48213 }

// GET /media/documents/0f8fad5b-d9cb-469f-a165-70867728950e
// 200, 206 with Range, 304 with If-None-Match, 404 for anything else
```

Mount `mediaRoutes` **after** the middlewares that authenticate: the kinds'
callbacks read the context they add (`defineMediaKind<Viewer>` names what
they read, and `plugin` refuses an app that does not give it).

## The routes

| route | does |
| --- | --- |
| `PUT <prefix>/<kind>` | stores the raw body under a fresh key; answers `{ key, contentType, size }` (and `scan` for a kind with [`scan`](#scanning-uploads)) |
| `GET <prefix>/<kind>/<key>` | streams the file: `Range`, `ETag`, `If-None-Match`, `If-Range` |
| `GET <prefix>/<kind>/<key>/<size>` | a named rendition, for a kind that lists `sizes` |
| `DELETE <prefix>/<kind>/<key>` | for a kind with `authorizeDelete`: removes the file and every rendition listed in `sizes`; `204`, also when nothing was there |

`prefix` is `/media` by default. A file lives in the bucket at
`<kind>/<key>` (`<kind>/<key>/<size>` for a rendition, `<size>.<ext>` with `keyExtension`).

## A kind

| option | |
| --- | --- |
| `name` | a URL segment and the bucket folder: lower-case words and digits joined by hyphens, starting with a letter |
| `accept` | the content types an upload may have, exact (`image/png`), no partial wildcard (`image/*`). `'*'` alone takes any type, for a general file manager: a type with a known signature is sniffed, any other is stored as declared (`application/octet-stream` when the upload declares none), and a file whose type is not one this package can sniff (PNG, JPEG, GIF, WebP, AVIF, PDF, MP3, AAC, Ogg, WAV, MP4, QuickTime, WebM) or exactly `text/plain` is served `application/octet-stream` with `Content-Disposition: attachment` (`image/svg+xml` and every `+xml` type are downloads). It takes `sizes` (the app writes them, see the guide's "Sizes your own worker writes") but no `renditions`. A body with no `Content-Length` is held in memory up to `maxBytes` (see [memory and deadlines](./docs/guide.md#uploads-memory-and-deadlines)): send `Content-Length`, above all with a large `maxBytes`. With `'*'`, `sniff: true` behaves as `'known'` and `sniff: false` checks none |
| `maxBytes` | the most bytes an upload may have: a safe integer, 1 or more |
| `authorizeWrite(ctx)` | may the caller upload; `false` is a 403, or answer a refusal of your own (`{ code, status }`, see Refusals) |
| `authorizeRead(ctx, key)` | may the caller read this key; `false` is a **404**, the answer for a file that is not there, or a refusal of your own. Or `public: true` for a kind anyone may read |
| `authorizeDelete(ctx, key)` | optional; declaring it mounts `DELETE`; `false` is a 403; `{ code: 'in_use', status: 409 }` refuses with that code and status |
| `throttle(ctx)` | optional, called after `authorizeWrite` and before a byte is read: `true`/nothing lets it through, `false` is a 429, a number is a 429 with that `Retry-After` |
| `quota(ctx, { declared, type })` | optional, called after the type and the declared-length checks and before a byte is read: `declared` is the request's `Content-Length` (`undefined` when it sent none), `ctx.request` the request. `true` lets it through, `false` is a 403, `{ code: 'quota_exceeded', status: 402 }` refuses with that code and status. A `quota` that throws is a `500` |
| `sizes` | optional names of the sizes stored beside the file, served at `GET <kind>/<key>/<size>`: made by `renditions` at upload, or written by your own code (a worker) at `mediaPlace(kind, prefix)(key, size)`, on any kind, `accept: '*'` included. A size not written yet is a 404 |
| `renditions` | optional `{ types, make }`: what each upload is made into, stored under its `sizes` before the `PUT` answers. `withImageRendition` gives one. Its optional `keyExtension` (a file extension) ends every rendition key in it, for a bucket that stores `<size>.webp`; `withImageRendition({ keyExtension: true })` takes the format's |
| `keepOriginal` | `true` by default. `false` stores the renditions alone: the upload is held in memory (up to `maxBytes`), made into its sizes and never written, so its EXIF/GPS never reaches the bucket; `GET <kind>/<key>` is then a 404. Needs `renditions`. A list of accepted types (`['application/pdf']`) keeps the original of those types only: images and PDFs in one kind, the PDF's bytes stored, the images' not |
| `renditionTypes` | optional: the accepted types `renditions` is made from. Default: every accepted type, or, with a `keepOriginal` list, the types the list leaves out. Every accepted type must be kept or listed here |
| `attachment` | optional: `true` or a list of accepted types served with `Content-Disposition: attachment` (a download, never shown inline), the file and its sizes. Default: off, a PDF stays `inline` |
| `cacheControl` | optional `Cache-Control` of the kind's 200, 206 and 304 answers; default `private, max-age=31536000, immutable` (`public, …` for a public kind). `'private, no-cache'` makes the browser revalidate on every use, so `authorizeRead` runs each time and the `ETag` answers a cheap `304`. Refusals stay `no-store` |
| `sniff` | `true` by default: the first bytes must be those of the declared type, and a type with no known signature is refused at declaration. `'known'` checks the types that have a signature and takes the others in `accept` as declared (a kind mixing PDF and docx). `false` checks none |

| `scan` | optional: scan each upload for malware before its key is answered, see [Scanning uploads](#scanning-uploads) |

`defineMediaKind` throws where it is declared on a bad name, an empty
`accept` (`accept: '*'` is the one wildcard allowed, `image/*` still throws), a `maxBytes` that is not a safe integer of 1 or more, a
type this package cannot sniff (without `sniff: 'known'` or `sniff: false`), a `sizes` entry that
is not a name, or a private kind with no `authorizeRead` (give it, or
`public: true`). The types refuse the last one too, and `public: true`
together with `authorizeRead`. It throws on `renditions` too: `accept: '*' takes no renditions` (its `sizes` alone are fine),
`renditions needs sizes, the names of what it makes`, `renditions lists no
content type`, and `renditions type … is not an exact content type`.

A callback that **throws** is not a refusal: its error goes to the app's error
handling (a `500` by default), as any handler's would. `authorizeWrite` and
`throttle` and `quota` run before a byte of the body is read, so nothing is stored.

## What an upload checks, in order

1. `authorizeWrite`: 403.
2. `throttle`: 429.
3. The `Content-Type` is in `accept`: 415. With `accept: '*'` any well-formed type passes, and no `Content-Type` is stored as `application/octet-stream`.
4. The declared `Content-Length` is within `maxBytes`: 413, before the body is read. A declared `Content-Length: 0` is refused 400 (`empty_body`) here, before `quota`, and one that is not a number is `size_mismatch`.
5. `quota`, given that declared length: 403, or the refusal of your own. Still before the body is read.
6. The body is not empty: 400 (a body with no declared length that turns out empty; a declared `Content-Length: 0` was refused at step 4).
7. The first bytes are the type's (PNG, JPEG, GIF, WebP, AVIF, PDF, MP3, AAC (`audio/aac`, ADTS), Ogg, WAV, MP4 audio (`audio/mp4`), MP4 video, QuickTime (`video/quicktime`, brand `qt  `), WebM): 415. With `sniff: 'known'` a type outside this list is not checked; with `sniff: false` none is.
8. For a kind with `scan`, the verdict on the whole body: 422 `infected`, or
   503 `unavailable` when the scanner did not answer. A body that streams is
   scanned as it goes to the bucket and removed if refused; a body held in
   memory is judged before anything is written.
9. For a kind with `renditions`, once the file is stored: its renditions are
   made and stored. A picture that cannot be made into them is 422 (or 415),
   and the file is removed.

A body that **declares its length** streams straight into the bucket, never
held in memory. One that does not (chunked) is held up to `maxBytes` and
refused 413 as soon as it outgrows it, because the bucket needs the length
before the first byte: the memory it costs is `maxBytes` × the chunked uploads
in flight, so a server in front should send `Content-Length`. A body that ends
short or runs long is refused and nothing is stored. The upload's idle
deadline (`writeTimeoutMs`, 60 s) starts over after each chunk, so a slow
upload that keeps moving is never cut; a client that sends nothing for that
long is refused `408 stalled`.

## What a read answers

| request | answer |
| --- | --- |
| a key that is not a UUID, a refused reader, a missing object | `404` (identical) |
| `If-None-Match` with the file's ETag (or `*`) | `304`, no body |
| `Range: bytes=0-99`, `bytes=100-`, `bytes=-500` | `206` with `Content-Range` |
| a range starting past the end | `416` with `Content-Range: bytes */<size>` |
| several ranges, another unit, a malformed `Range` | `200`, the whole file |
| `If-Range` that is not the file's ETag | `200`, the whole file |

Headers on every file: `Cache-Control: private, max-age=31536000, immutable`
(`public, …` for a public kind: the key is fresh per upload, so what is under
it never changes), `ETag`, `Accept-Ranges: bytes`, `X-Content-Type-Options:
nosniff`, `Cross-Origin-Resource-Policy: same-origin` (`cross-origin` for a
public kind), `Content-Security-Policy: sandbox; default-src 'none'`, and
`Content-Disposition: inline` for a PDF. A stored type the kind does not accept
is served as `application/octet-stream` with `attachment`. A kind with
`accept: '*'` serves only the types it can sniff and `text/plain`, by exact name,
as stored; every other type is that download.

If an earlier middleware sets `Cache-Control: no-store` on every response,
exempt the media prefix: `no-store` would defeat the year of caching.

A year of `immutable` caching has a cost: a `DELETE`, or a reader who loses
the permission, does not reach a client that already cached the file. That
browser keeps serving it from its cache until the entry expires or is evicted.
For content a reader can lose access to, set `cacheControl: 'private, no-cache'`
on the kind: the browser revalidates on every use, `authorizeRead` runs each
time, and a `304` costs no body. See the [guide](https://github.com/softistx/alxia/blob/develop/packages/media/docs/guide.md#caching-deletes-and-lost-permissions).

## Refusals

Every refusal has a code and a status, and the same typed `MediaRefusal`:

| code | status |
| --- | --- |
| `unauthenticated` | 401: no viewer; answered by a guard, never by default (see below) |
| `not_found` | 404 |
| `forbidden` | 403 |
| `unsupported_type` | 415 (`accept` in the body lists the types) |
| `too_large` | 413 (`limit` in the body) |
| `empty_body`, `size_mismatch`, `interrupted` | 400 |
| `stalled` | 408: the client sent nothing for `writeTimeoutMs` |
| `range_not_satisfiable` | 416 (the size is in `Content-Range: bytes */<size>`, not in the body) |
| `throttled` | 429 (`Retry-After`, and `retryAfter` in the body, when the throttle gave seconds) |
| `unprocessable` | 422: the renditions could not be made (`reason` in the body: `decode`, `dimensions`, `pixels`; `min` for `dimensions`) |
| `invalid_crop` | 400: the crop of an image kind with `crop` is not three whole numbers or does not fit the picture |
| `infected` | 422: the kind's `scan` found a threat (the signature is never in the body) |
| `unscannable` | 422: the scanner could not look inside and the kind has `onUnscannable: 'refuse'` (`reason` in the body: `encrypted`, `limits`, `too-large`) |
| `unavailable` | 503: the bucket did not answer, or the kind's scanner did not (`Retry-After`) |

**Refusals of your own.** `authorizeWrite`, `authorizeRead` and
`authorizeDelete` may answer a `MediaDenial` instead of `false`: a snake_case
`code`, a `status` from 400 to 599 and optional `params` that the body carries
beside the code. `authorizeDelete: async (ctx, key) => (await inUse(key)) ?
{ code: 'in_use', status: 409, params: { count: 3 } } : true` answers
`409 { error: 'in_use', count: 3 }` and removes nothing. `params` cannot rename
`error`, `type`, `status`, `title`, `detail` or `instance`. A malformed denial
is the app's bug, a `500`. For a code of this table, `status` may be left
out: a guard that sees no viewer answers `{ code: 'unauthenticated' }` and the
route answers `401 { error: 'unauthenticated' }` (`403` stays what `false`
means, `404` for a read). The `refusal` option sees it like any other
(`refusal.code`, `refusal.status`, `refusal.details.params`).

`@softistx/alxia-react-router/media` answers in the same shape. Besides these, it has
codes of its own, which only a BFF relay gives: `unauthenticated` (401),
`forbidden` (403, a cross-site request), `method_not_allowed` (405),
`length_required` (411), `proxy_misconfigured` (500) and `unavailable` (502 or
504, the API did not answer). `forbidden` and `unavailable` are also API codes,
with the status above.

The body is `{ error: <code> }` plus the extras above, or an RFC 9457 problem
under `alxia({ errors: 'problem' })`. Every refusal is sent with
`Cache-Control: no-store`. Answer in your own format with the `refusal`
option; `MEDIA_REFUSAL_STATUS` maps each code to its status, and
`isMediaRefusal(error)` tells a refusal from any other error, whichever copy
of the package threw it:

```ts
import { alxia } from '@softistx/alxia';
import { isMediaRefusal, MEDIA_REFUSAL_STATUS, mediaRoutes } from '@softistx/alxia-media';
import type { MediaBucket } from '@softistx/alxia-media';

declare const bucket: MediaBucket;

alxia().plugin(
	mediaRoutes([], {
		bucket,
		refusal: (refusal, ctx) =>
			// a 503 keeps the default body; the rest in the app's format
			refusal.status === MEDIA_REFUSAL_STATUS.unavailable
				? undefined
				: ctx.reply(refusal.status, { errors: [{ code: `media.${refusal.code}` }] }),
	}),
);

export function describeFailure(error: unknown): string {
	return isMediaRefusal(error) ? `media refused: ${error.code}` : 'unexpected';
}
```

## Scanning uploads

A kind with `scan` has each upload scanned for malware before its key is
answered. The scanner is yours to give: any object with an `open` method that
returns `{ write, end, abort }`, the `MediaScanner` type.
[`@softistx/scan`](https://www.npmjs.com/package/@softistx/scan) (ClamAV) is one,
and is not a dependency of this package.

```ts
import { defineMediaKind, type MediaScanner } from '@softistx/alxia-media';

declare const scanner: MediaScanner; // createScanner(…) of @softistx/scan
declare function queueLaterScan(key: string): Promise<void>;

export const attachments = defineMediaKind<{ viewer: { member: boolean } }>({
	name: 'attachments',
	accept: ['application/pdf', 'image/png'],
	maxBytes: 20 * 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
	scan: {
		scanner,
		// outsiders are refused while the scanner is down, members are not
		onUnavailable: ({ viewer }) => (viewer.member ? 'accept' : 'refuse'),
		scanned: async (_, outcome) => {
			if (outcome.status === 'pending') await queueLaterScan(outcome.key);
		},
	},
});
// PUT answers { key, contentType, size, scan: 'clean' | 'pending' | 'unscannable' }
```

| option of `scan` | default | |
| --- | --- | --- |
| `scanner` | required | a `MediaScanner` |
| `onUnavailable` | `'refuse'` | when the scanner cannot be asked, breaks or is late: `'refuse'` is `503 unavailable` with `Retry-After`; `'accept'` stores the file and answers `scan: 'pending'`. A value, or a function of the request's context answering one |
| `onUnscannable` | `'accept'` | an encrypted or oversized file: `'accept'` answers `scan: 'unscannable'`, `'refuse'` is `422 unscannable` |
| `timeoutMs` | `120000` | how long each wait for the scanner may take (opening, a chunk, the verdict). It is long because a scanner reloading its signatures can be silent for over 30 s |
| `retryAfter` | `30` | the `Retry-After`, in seconds, of the `503` |
| `scanned(ctx, outcome)` | none | the outcome with the `key`, `contentType` and `size`: `clean`, `pending` (with `error`), `unscannable` (with `reason`) or `infected` (with `signature`). Not called for an upload refused as `unavailable` or `unscannable`. If it throws, the upload fails and what was stored is removed |

A body that declares its length is scanned while it streams to the bucket, so
a slow scanner slows the upload and the file is never held in memory for it.
A verdict that refuses removes what was stored, before any rendition is made.
The upload's request is given `writeTimeoutMs` plus `scan.timeoutMs` as its
idle time, and a client that stops sending is still `408 stalled` after
`writeTimeoutMs`.

Only what the upload route stores is scanned: not the renditions made from it,
nor sizes your own code writes. A virus scanner mostly finds **known** threats.
A `clean` verdict is not a guarantee: keep serving untrusted files as downloads,
with a safe type (`attachment`, a narrow `accept`).

## Sizes your own code writes

`sizes` with no `renditions` are names only: nothing makes them at upload. A
worker stores each object, and `GET <kind>/<key>/<size>` serves it with the
original's `authorizeRead` and `cacheControl`, and the stored object's own
`Content-Type` and `ETag`. Not written yet, or not declared: `404`. A `DELETE` of
the original removes its declared sizes too.

```ts
const files = defineMediaKind({
	name: 'files',
	accept: '*',
	sizes: ['thumb', 'preview'],
	maxBytes: 95 * 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer !== null,
	authorizeRead: ({ viewer }) => viewer !== null,
});

// in a worker, once the preview is made
await bucket.put({ key: mediaPlace('files', prefix)(key, 'thumb') }, webp, {
	type: 'image/webp',
});
```

## Images: `@softistx/alxia-media/image`

It needs Bun 1.4.1 or later (`Bun.Image`) and the optional peer
`@softistx/image`, from npmjs.
Importing the subpath without the peer fails at startup with
`@softistx/alxia-media/image needs @softistx/image, …`; a bundled server carries the
peer in its bundle.

`withImageRendition({ sizes })` gives a kind square renditions of every
picture it takes, made **at upload**: once the original is stored,
`@softistx/image` decodes it (first bytes checked, EXIF rotation applied, the
centred square of its short side, every piece of metadata stripped), resizes
it to each size and stores it as a PNG at `<kind>/<key>/<size>` (`<size>.png` with `keyExtension`), before the
`PUT` answers. A `GET` only streams what was stored, with the same `Range`,
`ETag` and `304` as the file, each size its own `ETag`. The original stays as
uploaded.

```ts
import { defineMediaKind } from '@softistx/alxia-media';
import { withImageRendition } from '@softistx/alxia-media/image';

export const logos = defineMediaKind({
	name: 'logos',
	accept: ['image/png', 'image/jpeg', 'image/webp'],
	maxBytes: 2 * 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
	...withImageRendition({ sizes: [256, 64] }),
});
// GET /media/logos/<key>/64: a 64 px PNG square; /media/logos/<key>/32: 404
```

| option | default | |
| --- | --- | --- |
| `sizes` | required unless `full` is set | the square sides, in pixels (1 to 4096, unique); each size is named by its number |
| `format` | `'png'` | `'png'` or `'webp'` |
| `minSide` | the largest size | the smallest side a picture may have: nothing is enlarged |
| `maxPixels` | `25000000` | the most pixels a picture may claim |
| `quality` | `80` | the WebP quality of the resize; with `format: 'png'` it is a `TypeError` at declaration |
| `concurrency` | `2` | how many pictures are decoded at once |
| `full` | none | `{ fit: 'inside', maxSide }`: the whole picture, aspect ratio kept, longer side at most `maxSide` (1 to 8192), never enlarged, metadata stripped; served at `/<key>/full`. `sizes` may then be left out |
| `fit` | `'cover'` | `'cover'` is the centred square; `'inside'` keeps the whole picture, aspect ratio kept, inside a `size` x `size` box and never enlarged (no `crop` with it) |
| `enlarge` | `true` | `false` makes a size at the picture's own side when it is smaller (a 20 px picture gives a 20 px thumbnail for `256`), never blown up; `minSide` still refuses a picture that is too small |
| `crop` | none | `'query'` reads the square from the upload's `?x=&y=&size=`; a function of the request returns `{ x, y, size }` (or `undefined` for the centred default). A crop that does not fit is `400 invalid_crop` |

`crop: 'query'` behind `@softistx/alxia-react-router/media` needs that proxy to
forward the query: `forwardQuery: ['x', 'y', 'size']`, or the crop never
reaches the API and the centred default is made.

A picture that cannot be decoded, or is smaller than `minSide`, is
`422 unprocessable` (`reason`: `decode`, `dimensions` with `min`, `pixels`); a format
`@softistx/image` does not decode (GIF, AVIF, HEIC on Linux) is
`415 unsupported_type`. Nothing stays stored then. Keep `accept` to PNG,
JPEG and WebP. See the [guide](https://github.com/softistx/alxia/blob/develop/packages/media/docs/guide.md#images).

## Options of `mediaRoutes`

| option | default | |
| --- | --- | --- |
| `bucket` | required | a bound `@softistx/s3` bucket whose key is the `key` it is given |
| `prefix` | `/media` | where the routes are mounted |
| `readTimeoutMs` | `10000` | how long the bucket may take to start answering a read |
| `writeTimeoutMs` | `60000` | the idle deadline of an upload, restarted at each chunk: a client that stalls is `408 stalled` |
| `refusal` | none | answers a refusal in your format; return `undefined` for the default |
| `keyPrefix(ctx, kind)` | none | folders every object of the request lives under (`tenants/<id>`): writes, reads and deletes use `<prefix>/<kind>/<key>[/<size>]`, so a request reaches only its own prefix. It may throw a `MediaRefusal`. Segments are letters, digits and `. _ = -`, else a `TypeError` (500) |
| `uploaded(uploaded, ctx)` | none | shapes the `200` body of an upload from `{ key, contentType, size, kind, sizes, renditions }` (`renditions`: `{ size, contentType, width?, height? }` per stored size, the pixel size of each picture made by `@softistx/alxia-media/image`); if it throws, what was stored is removed. A kind with `scan` also gives it `scan` |

## Exports

| export | |
| --- | --- |
| `defineMediaKind`, `mediaRoutes` | a kind, and the routes of some kinds |
| `newMediaKey`, `isMediaKey`, `mediaObjectKey`, `mediaPlace`, `isMediaKindName`, `MediaKey`, `MediaPlace` | keys, and whether a string is a valid kind name |
| `MediaRefusal`, `isMediaRefusal`, `MEDIA_REFUSAL_STATUS` | the refusal class, its guard across package copies, and the status of each code |
| `MEDIA_SIGNATURES` | the content types this package sniffs, each with its signature check |
| `MediaKindInput`, `MediaKind`, `MediaContext`, `ThrottleDecision`, `MediaUploadIntent` | what `defineMediaKind` takes and gives, what the callbacks read, what `throttle` answers, what `quota` is given (`declared`, `type`) |
| `MediaRoutesOptions`, `MediaBucket`, `MediaUpload`, `MediaUploaded` | the options of `mediaRoutes`, the bucket it takes, what a `PUT` answers, what the `uploaded` hook is given |
| `MediaScan`, `MediaScanFallback`, `MediaScanSettings` | a kind's `scan`, `'refuse' \| 'accept'`, and `scan` with its defaults filled, as `MediaKind.scan` holds it |
| `MediaScanner`, `MediaScanSession`, `MediaScanVerdict` | what a scanner is: `open`, then `write`/`end`/`abort`, and what `end` answers |
| `MediaScanOutcome`, `MediaScanStatus` | what `scanned` is given, and the `scan` of the upload's answer |
| `MediaDenial`, `MediaVerdict` | the refusal an `authorize*` callback may answer (`{ code, status?, params? }`), and `boolean \| MediaDenial` |
| `MediaRefusalCode`, `MediaRefusalDetails`, `MediaRefusalStatus` | a refusal's code, its extras, its status |
| `MediaRenditions`, `MediaRendition` (optional `width`/`height`), `MediaStoredRendition`, `MediaFile` | a kind's `renditions`, one rendition it makes, the stored file it is given |

| subpath | exports |
| --- | --- |
| `@softistx/alxia-media/image` | `withImageRendition`, and the types `ImageRenditionOptions`, `ImageRendition`, `ImageCrop`, `ImageFull` (needs the optional peer `@softistx/image`) |

## Keys

`newMediaKey()` makes one (a lower-case UUID), `isMediaKey(value)` checks one,
`mediaObjectKey(kind, key, size?)` is its bucket key **when no `keyPrefix` is
set** (and no `keyExtension`: it never adds one). With a prefix, the object lives at `<prefix>/<kind>/<key>[/<size>]`
(`<size>.<ext>` with `keyExtension`):
`mediaPlace(kind, prefix, extension?)(key, size?)` computes it, with the prefix your
hook returns for that request. A key is the only thing a record keeps.

## Testing

The package's own specs run against a real S3 API: SeaweedFS, started by
`@softistx/s3/testing`, with no Docker. See the
[guide](https://github.com/softistx/alxia/blob/develop/packages/media/docs/guide.md#testing).

## Documentation

[Guide](https://github.com/softistx/alxia/blob/develop/packages/media/docs/guide.md), [troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/media/docs/troubleshooting.md),
[roadmap](https://github.com/softistx/alxia/blob/develop/packages/media/docs/roadmap.md).
