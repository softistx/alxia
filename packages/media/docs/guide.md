# Guide

## The idea

A browser never talks to the bucket. It asks your server, and your server
streams the object back:

```
browser  ->  your server (@softistx/alxia-media routes)  ->  private bucket
```

That removes a whole class of setup: no presigned URL to sign per read, no
public hostname for storage, no CORS rule on the bucket, no `img-src` for
another origin in your CSP. The cost is that file bytes cross your server,
which `@softistx/alxia-media` keeps cheap by streaming them in both directions.

A file is identified by its **key**, a UUID the upload answers. A record keeps
the key, never a URL.

## Mounting the routes

```ts
import { alxia } from '@softistx/alxia';
import { defineMediaKind, mediaRoutes } from '@softistx/alxia-media';
import { bindBucket, defineBucket } from '@softistx/s3';

interface Session {
	readonly session: { userId: string; roles: readonly string[] } | null;
}

const bucket = bindBucket(
	defineBucket({ bucket: 'media', key: (p: { key: string }) => p.key }),
	{ accessKeyId: 'id', secretAccessKey: 'secret', endpoint: 'http://s3:9000' },
);

const questionFiles = defineMediaKind<Session>({
	name: 'question-files',
	accept: ['image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'application/pdf'],
	maxBytes: 10 * 1024 * 1024,
	authorizeWrite: ({ session }) => session?.roles.includes('editor') === true,
	authorizeRead: ({ session }) => session !== null,
});

export const app = alxia()
	.derive(({ request }) => ({ session: readSession(request) }))
	.plugin(mediaRoutes([questionFiles], { bucket }));

declare function readSession(request: Request): Session['session'];
```

The bucket is bound with a `key` function that returns the `key` it is given:
the routes choose the layout (`<kind>/<key>`) and pass their own deadlines.

**Authenticate before you mount.** `mediaRoutes` reads nothing about the
caller: `authorizeRead` and `authorizeWrite` receive the context your earlier
middlewares built. **API keys must be refused by your own
middleware before the routes are mounted**: the routes do not look at how the
caller authenticated, so a key that your middleware lets through is a caller
the callbacks will see. Do the same for any other credential you do not want
to serve media to.

## Who may read

`authorizeRead(ctx, key)` decides per key, so the rule can depend on the
record that carries it:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

declare function isInPublishedQuiz(key: string): Promise<boolean>;
declare function isInViewersAttempt(userId: string, key: string): Promise<boolean>;

interface Viewer {
	readonly viewer: { id: string; canEdit: boolean } | null;
}

export const questionMedia = defineMediaKind<Viewer>({
	name: 'question-media',
	accept: ['image/png'],
	maxBytes: 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer?.canEdit === true,
	authorizeRead: async ({ viewer }, key) => {
		if (viewer === null) return false;
		if (viewer.canEdit) return true;
		return (await isInPublishedQuiz(key)) || (await isInViewersAttempt(viewer.id, key));
	},
});
```

A refusal and a missing object both answer `404` with the same body, so a
caller cannot tell a key that exists from one that does not. `authorizeRead`
runs only for a key that is a well-formed UUID; anything else is a 404 before
your code is called.

A **public** kind (`public: true`) has no `authorizeRead` and is served with
`Cache-Control: public` and `Cross-Origin-Resource-Policy: cross-origin`.
Choose it deliberately: anyone who learns a key can read the file.

## Who may write, and how often

`authorizeWrite` is the permission. `throttle` is the budget, and it runs
**after** the permission, so a caller who may not upload spends none of it, and
**before** a byte of the body is read:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

const uploads = new Map<string, { count: number; resetAt: number }>();

function spend(userId: string, limit: number, windowMs: number): number | true {
	const now = Date.now();
	const entry = uploads.get(userId);
	if (entry === undefined || entry.resetAt <= now) {
		uploads.set(userId, { count: 1, resetAt: now + windowMs });
		return true;
	}
	entry.count += 1;
	return entry.count <= limit ? true : Math.ceil((entry.resetAt - now) / 1000);
}

export const avatars = defineMediaKind<{ user: { id: string } }>({
	name: 'avatars',
	accept: ['image/png', 'image/jpeg'],
	maxBytes: 512 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
	// true lets it through; a number refuses with that Retry-After
	throttle: ({ user }) => spend(user.id, 10, 60_000),
});
```

Use your shared limiter (`@softistx/alxia-redis` for several processes) the same way:
the callback returns `true`, `false` or the seconds to wait.

A callback that **throws** (a database that is down inside `authorizeRead`,
say) is not a refusal: the error goes to the app's error handling, a `500` by
default, like any handler's. `authorizeWrite` and `throttle` run before a byte
of the body is read, so a throw there stores nothing. Return `false` for a
caller you mean to refuse.

### A storage quota, before the body

`throttle` counts uploads; it does not know how big this one is. `quota` is
given the **declared `Content-Length`** and the request's context, after the
permission, the throttle, the type and the `maxBytes` checks, and before a byte
of the body is read, so an upload over the account's storage is refused with
nothing stored and nothing to delete afterwards:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

declare function usedBytes(tenantId: string): Promise<number>;
const LIMIT = 5 * 1024 * 1024 * 1024;

export const files = defineMediaKind<{ tenant: { id: string } }>({
	name: 'files',
	accept: ['application/pdf'],
	maxBytes: 50 * 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
	quota: async ({ tenant }, { declared }) => {
		// A body with no declared length is held in memory up to maxBytes,
		// so count the worst case rather than nothing.
		const needed = declared ?? 50 * 1024 * 1024;
		if ((await usedBytes(tenant.id)) + needed <= LIMIT) return true;
		return { code: 'quota_exceeded', status: 402 };
	},
});
```

`true` lets the upload through, `false` is a 403, and a `{ code, status }`
refusal is answered as it says. The request itself is `ctx.request` when you
need a header of your own. The declared length is the client's claim: the body
is still refused if it is longer or shorter, so the claim can only make the
check stricter than the truth, never let a larger file through.

## Uploads: memory and deadlines

A body that declares its `Content-Length` streams into the bucket: whatever
its size, the server holds a chunk or two. A **chunked** body (no
`Content-Length`) is held in memory until it ends, up to the kind's
`maxBytes`, because the bucket needs the length before the first byte. The
chunks are handed to the bucket as they are, never copied into one buffer, so
one such upload costs about `maxBytes`; the worst case is `maxBytes` × the
chunked uploads in flight at once. Size `maxBytes` with that in mind, and have
a server in front of the API (a page server, a BFF) send `Content-Length`.

`writeTimeoutMs` (60 s by default) is an **idle** deadline on the body: each
read of the client's next chunk gets that long, and it starts over after each
one, for a chunked body as for a declared one. A client that sends nothing for
that long is refused `408 stalled`: the reader is cancelled and nothing is
stored. A slow upload that keeps moving is never cut. The bucket's own waits
(taking the bytes, answering after the last one) have the same deadline, and a
bucket that stalls is `503 unavailable`.

## Scanning uploads

A kind with `scan` is judged by a virus scanner before its key is answered. The
options and an example are in the
[README](https://github.com/softistx/alxia/blob/develop/packages/media/README.md#scanning-uploads);
this is how to choose them.

The scanner is a port, `MediaScanner`: `open()` gives a session, `write()` takes
each chunk, `end()` answers `{ status: 'clean' }`, `{ status: 'infected',
signature }` or `{ status: 'unscannable', reason }`, and `abort()` drops a session
whose upload failed. Anything that rejects means the scanner is unavailable.
`@softistx/scan`'s scanner fits as it is. `open()` is given the request's
`signal`, and a `timeoutMs` so large that it never ends a session first: each
wait is bounded by `scan.timeoutMs` instead, so a slow client does not use up
the scanner's time.

- **Who may upload while the scanner is down.** `'refuse'` (the default) is the
  safe answer for files strangers send. `'accept'` keeps the application working
  and leaves you with files to scan later: record `scan: 'pending'` from
  `scanned` or from the `uploaded` hook, hold those files back if you must
  (`authorizeRead`), and queue the scan.
- **Encrypted and oversized files.** A scanner cannot see inside a
  password-protected archive. Accepted as `unscannable` by default; set
  `onUnscannable: 'refuse'` where nobody has a reason to send one.
- **The signature** of a threat goes to `scanned` and to the refusal's `cause`
  (for your logs), never into the response.
- **Memory and time.** A body with a `Content-Length` streams to the bucket and
  to the scanner at once, at the pace of the slower one. A chunked body, or a
  kind that stores renditions only, is held in memory as it is without `scan`,
  and judged before anything is written. A server in front of the API must allow
  the request the time of a verdict: up to `scan.timeoutMs` after the last byte.

A scanner mostly finds known threats. It does not replace serving untrusted files
as downloads of a safe type.

## Deleting

A kind with `authorizeDelete` gets `DELETE <prefix>/<kind>/<key>`. It removes
the file and every rendition in `sizes`, and answers `204` whether or not
anything was there. The route does not know which records carry a key; decide
that in `authorizeDelete` (refuse while a record still carries it), or sweep
unreferenced keys yourself.

Refusing with `false` is a `403` (a `404` for a read). A guard that sees no
viewer says so with `{ code: 'unauthenticated' }`: `401 { error:
'unauthenticated' }`, with no `status` to give, since the package knows it. An
app that answers 401 without a viewer, then 404 for an unknown tenant, then 403
writes `authorizeRead: ({ viewer }) => viewer ? check(viewer) : { code:
'unauthenticated' }`. Nothing changes for a guard that answers `true` or
`false`. To tell the caller why, answer a refusal of
your own, with its code, status and the numbers the page words it from:

```ts
import { defineMediaKind } from '@softistx/alxia-media';

declare function countReferences(key: string): Promise<number>;

export const attachments = defineMediaKind({
	name: 'attachments',
	accept: ['application/pdf'],
	maxBytes: 5 * 1024 * 1024,
	authorizeWrite: () => true,
	public: true,
	authorizeDelete: async (_ctx, key) => {
		const count = await countReferences(key);
		return count === 0 || { code: 'in_use', status: 409, params: { count } };
	},
});
// DELETE /media/attachments/<key> -> 409 { "error": "in_use", "count": 2 }, nothing removed
```

`authorizeWrite` and `authorizeRead` take the same answer (a quota's `402`, a
file archived `410`). `params` is added to the body beside the code; under
`errors: 'problem'` it becomes the problem's extension members. The `refusal`
option receives it as `refusal.details.params`.

## One folder per tenant

`keyPrefix(ctx, kind)` puts every object of a request under folders of its
own, and reads and deletes look only there:

```ts
import { alxia } from '@softistx/alxia';
import { defineMediaKind, MediaRefusal, mediaRoutes } from '@softistx/alxia-media';
import type { MediaBucket } from '@softistx/alxia-media';

declare const bucket: MediaBucket;
declare function tenantOf(request: Request): string | undefined;

const files = defineMediaKind({
	name: 'files',
	accept: ['application/pdf'],
	maxBytes: 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
});

export const app = alxia().plugin(
	mediaRoutes([files], {
		bucket,
		keyPrefix: ({ request }, kind) => {
			const tenant = tenantOf(request);
			if (tenant === undefined) throw new MediaRefusal('forbidden');
			return `tenants/${tenant}`;
		},
	}),
);
// PUT stores tenants/<id>/files/<key>; another tenant's GET of that key is a 404
```

To place a key by hand (a migration script), `mediaPlace` checks the prefix too:

```ts
import { mediaPlace } from '@softistx/alxia-media';

const place = mediaPlace('files', 'tenants/acme');
place('0b1c2d3e-0000-4000-8000-000000000000', 'thumb'); // tenants/acme/files/<key>/thumb
```

The prefix is resolved first, once per request, so a tenant that guesses
another's key finds nothing: the key alone never names an object. Segments
are letters, digits and `. _ = -` joined by `/`; anything else (`..`, an empty
segment, a leading `/`) is the app's bug and throws a `TypeError`, a `500`,
since silently changing a prefix could move an object into another tenant's
folder. Existing objects are not moved when you add a prefix: keys written
before it are under `<kind>/<key>` and are not found. With a prefix,
`mediaObjectKey(kind, key)` is no longer the bucket key; use
`mediaPlace(kind, prefix, extension?)(key, size?)` (both exported; `extension` is the kind's
`renditions.keyExtension`, which `mediaObjectKey` never adds) in a migration script.

**Caching.** Keys are immutable and a public kind is served `public,
max-age=31536000, immutable`. If the prefix comes from something that is not
in the URL (a header, the host), a shared cache (CDN, proxy) would store one
tenant's answer and give it to another. Make such a kind private
(`authorizeRead`, served `private`), or have the cache vary on that header
(`Vary: X-Tenant`), or put the tenant in the URL (`prefix: '/media/<tenant>'`
per mount). A prefix derived from the path or the session cookie needs
nothing.

Behind `@softistx/alxia-react-router/media`, `crop: 'query'` needs
`forwardQuery: ['x', 'y', 'size']` on the proxy.

## Shaping the upload's answer

`uploaded(uploaded, ctx)` returns the `200` body, from the stored upload:

```ts
import { alxia } from '@softistx/alxia';
import { mediaRoutes } from '@softistx/alxia-media';
import type { MediaBucket } from '@softistx/alxia-media';

declare const bucket: MediaBucket;

export const app = alxia().plugin(
	mediaRoutes([], {
		bucket,
		uploaded: ({ key, sizes }) => ({ key, version: 1, sizes }),
	}),
);
// PUT /media/avatars -> { "key": "…", "version": 1, "sizes": ["256", "64"] }
```

`sizes` are the renditions actually stored. `renditions` lists the same ones
with their `contentType` and, for a picture made by `@softistx/alxia-media/image`, its
`width` and `height` in pixels, so you can store them beside the key without
reading the stored file:

```ts
import { alxia } from '@softistx/alxia';
import { mediaRoutes } from '@softistx/alxia-media';
import type { MediaBucket } from '@softistx/alxia-media';

declare const bucket: MediaBucket;

export const app = alxia().plugin(
	mediaRoutes([], {
		bucket,
		uploaded: ({ key, renditions }) => ({ key, renditions }),
	}),
);
// -> { "key": "…", "renditions": [{ "size": "full", "contentType": "image/webp", "width": 2560, "height": 1440 }] }
```

A `make` of your own sets `width` and `height` on the `MediaRendition` it
returns to have them here; left out, they are absent. If the hook throws, the file and
its renditions are removed before the error is answered.

## From a browser

```ts no-check
const response = await fetch('/media/question-files', {
	method: 'PUT',
	headers: { 'content-type': file.type },
	body: file, // a File streams; its length is declared
});
const { key } = await response.json(); // keep the key, not a URL

// later
<img src={`/media/question-files/${key}`} alt="" />
<audio controls src={`/media/question-files/${key}`} />
```

Audio and video need `Range` (Safari asks for `bytes=0-1` first); the routes
answer `206` and `Accept-Ranges: bytes`. The path is on your own origin, so a
CSP of `img-src 'self'` is enough.

### PDFs and the `sandbox` policy

Every file is sent with `Content-Security-Policy: sandbox; default-src 'none'`,
so a file opened on its own can run nothing on your origin. Chromium's built-in
PDF viewer may refuse to render a PDF served with `sandbox` (a blank page or a
download, in a tab or an `<iframe>`), where Firefox and Safari show it. The
header stays: it is what makes a stored file harmless. Check how your PDFs open
in Chromium; when they do not, render them in the page with a PDF library
(pdf.js) from the bytes `fetch` returns, or offer them as a download.

To make a type a download whatever the browser would do with it, set
`attachment` on the kind: `attachment: ['application/pdf']` (or `true` for
every type) adds `Content-Disposition: attachment` to its files and sizes, and
an image in the same kind still shows inline.

### Caching, deletes and lost permissions

A private file is sent with `Cache-Control: private, max-age=31536000,
immutable`: the key is fresh per upload, so what is under it never changes,
and a browser may keep it a year without asking again. The cost: a `DELETE`,
or a reader who loses the permission, does not reach a client that already
cached the file. That browser keeps showing it from its cache. Only clients
that have not fetched it yet see the `404`. Treat a file as readable, for
whoever already fetched it, until that cache entry is gone; a file that must
stop being readable on every device at once is not one a delete can recall.

For per-user content a reader can lose access to (a file readable only while
its quiz is published, or while a role holds), give the kind its own
`cacheControl`. The browser's cache is keyed by URL, not by user, so a year
of caching outlives the permission:

```ts
const material = defineMediaKind({
  name: 'material',
  accept: ['application/pdf'],
  maxBytes: 5_000_000,
  authorizeRead: (ctx, key) => canStillRead(ctx, key),
  cacheControl: 'private, no-cache', // revalidate on every use
});
```

`no-cache` lets the browser keep the file but ask before each use. The
request reaches the route, `authorizeRead` runs first, and a client that
sends `If-None-Match` with the file's `ETag` gets a `304` with no body (the
header is on 200, 206 and 304 answers alike). A reader who lost access gets
the `404`, so the stale copy is no longer shown. Refusals stay `no-store`.

## Behind a proxy or another server

When another server (a page server, say) sits between the browser and the API,
it must stream, not buffer, and pass these through:

- request: `Range`, `If-None-Match`, `If-Range`, `Content-Type`,
  `Content-Length` (for an upload), the body as a stream;
- response: the status (`200`, `206`, `304`, `416`), `Content-Type`,
  `Content-Length`, `Content-Range`, `ETag`, `Cache-Control`, `Accept-Ranges`.

It can also refuse an upload whose declared length is over the kind's limit
before it reaches the API. Have it send `Content-Length` with an upload: a
chunked body is held in the API's memory (see
[memory and deadlines](#uploads-memory-and-deadlines)).

If an app-wide middleware sets `Cache-Control: no-store`, exempt the media
prefix. The routes set their own `Cache-Control` per response; a refusal is
`no-store`.

## Keys already in a bucket

An object stored at `<kind>/<uuid>` is served as it is: name the kind after the
existing folder and keep the existing UUIDs as keys. The object's stored
`Content-Type` is what is served, when the kind accepts it (a kind with
`accept: '*'` serves it only when it is a type this package can sniff, or
`text/plain`; see "Any content type"). A kind with a single
accepted type serves objects stored without a type (or as a generic
`application/octet-stream`, what a bucket gives an object put with none) as
that type; an object stored as any other type it does not accept is a download.

## Images

`@softistx/alxia-media/image` turns a kind into an image kind: every picture it takes
is made into square renditions at upload, served at
`<prefix>/<kind>/<key>/<size>`. It needs **Bun 1.4.1 or later**, where
`Bun.Image` exists, and its optional peer `@softistx/image`. That peer is public on npmjs. Install it:

```sh
bun add @softistx/image
```

The subpath imports the peer by a literal specifier when it is imported, so
an app that bundles its server (`bun build`) carries `@softistx/image` in the
bundle, and an app without it fails at startup, not at the first upload.

`@softistx/alxia-media/image` is import-only: it loads the peer with a top-level
`await`, so `require('@softistx/alxia-media/image')` throws. Use `import`.

```ts
import { defineMediaKind } from '@softistx/alxia-media';
import { withImageRendition } from '@softistx/alxia-media/image';

interface Viewer {
	readonly viewer: { id: string; canUpload: boolean } | null;
}

export const avatars = defineMediaKind<Viewer>({
	name: 'avatars',
	accept: ['image/png', 'image/jpeg', 'image/webp'],
	maxBytes: 5 * 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer?.canUpload === true,
	authorizeRead: ({ viewer }) => viewer !== null,
	...withImageRendition({ sizes: [256, 64] }),
});
```

`withImageRendition` gives the kind its `sizes` (`['256', '64']`) and its
`renditions`. A page shows `/media/avatars/<key>/64` in a list and
`/media/avatars/<key>/256` on a profile; `/media/avatars/<key>` is the picture
as it was uploaded.

### Made at upload, not on read

The `PUT` stores the original, reads it back, has `@softistx/image` decode it,
and stores each size before it answers. A `GET` of a size streams a stored
object, exactly as the file is streamed, so:

- reading costs no decoding: a page with fifty thumbnails makes the server
  resize nothing, and nobody can make it resize by asking for sizes;
- each size is its own object, with its own `ETag`, `304` and `Range`;
- a picture that cannot be made into its sizes is refused to the person who
  uploads it (`422`), not served as a `404` to everyone after.

The cost is the upload's time (a decode and one resize per size) and the
storage of each size. A size added later exists only for pictures uploaded
after: older keys answer `404` at it until the app makes their renditions.

### What a rendition is

The centred square of the picture's short side, after the JPEG's EXIF
rotation, resized to the size, with every piece of metadata (EXIF, GPS, ICC,
XMP) removed. `format: 'png'` (the default) stores a PNG, for a PDF renderer
or a printer that draws only PNG and JPEG; `format: 'webp'` a smaller WebP for
a page. `@softistx/image` encodes the PNG itself (`quality` is the WebP's: giving it
with `format: 'png'` is a `TypeError` at declaration). Colour is not converted to sRGB.

By default nothing is enlarged: a picture whose short side is under
`minSide` (the largest size by default) is refused `422 unprocessable` with
`reason: 'dimensions'`. A smaller `minSide` accepts it, and then every size
above its short side is scaled up and comes out soft.

```ts
import { withImageRendition } from '@softistx/alxia-media/image';

export const thumbnails = withImageRendition({
	sizes: [512, 128],
	format: 'webp',
	minSide: 128, // a 300 px picture is taken; its 512 px size is scaled up, soft
	quality: 85, // the WebP quality, 1 to 100 (WebP only)
	maxPixels: 12_000_000, // refuse a picture claiming more: 422, reason 'pixels'
});
```

### Small pictures and whole pictures in a size

A size is a centred square of the short side, enlarged when the picture is
smaller than the size (a `minSide` below the size lets such a picture in).
Two options change that:

```ts
withImageRendition({ sizes: [256], minSide: 16, enlarge: false });
// a 20x20 picture: the 256 size is 20x20, not blown up
withImageRendition({ sizes: [256], fit: 'inside' });
// the whole picture, aspect ratio kept, inside 256x256, never enlarged
```

`enlarge: false` keeps the square crop and caps its side at the picture's;
`fit: 'inside'` drops the crop for the whole picture and takes no `crop`.

### Keeping the file extension on rendition keys

Renditions are stored at `<kind>/<key>/<size>`, with no extension. A bucket
that already holds `<kind>/<key>/256.webp` is adopted without copying a single
object by turning on `keyExtension`:

```ts
import { defineMediaKind } from '@softistx/alxia-media';
import { withImageRendition } from '@softistx/alxia-media/image';

export const avatar = defineMediaKind({
	name: 'avatar',
	accept: ['image/jpeg', 'image/png'],
	maxBytes: 2 * 1024 * 1024,
	public: true,
	authorizeWrite: () => true,
	authorizeDelete: () => true,
	...withImageRendition({ sizes: [256], format: 'webp', keyExtension: true }),
});
// PUT    stores   <prefix>/avatar/<key>/256.webp
// GET    /media/avatar/<key>/256   reads  <prefix>/avatar/<key>/256.webp
// DELETE removes  <prefix>/avatar/<key>/256.webp
```

The extension is the rendition's format (`webp` or `png`). The URL still ends
in `/256`, and the original (`<kind>/<key>`, with `keepOriginal`) keeps its
key. The option is off by default; turning it on or off later moves every
rendition key, so objects stored the other way answer `404`. With your own
`renditions`, set `keyExtension: 'webp'` (lower-case letters and digits, no
dot); `mediaPlace(kind, prefix, 'webp')` builds the same keys in your code.

### The whole picture

Squares lose the edges of a screenshot or a document. `full` adds the whole
picture, its aspect ratio kept, its longer side at most `maxSide` pixels. It
is never enlarged: a picture already within `maxSide` keeps its size. EXIF
rotation is applied and every metadata (GPS included) is stripped, and it is
stored in `format` under the size `full`. A kind with `full` only has
`sizes: ['full']`; beside squares it lists `['256', 'full']`.

```ts
import { withImageRendition } from '@softistx/alxia-media/image';

// a 2880x1800 PNG with GPS EXIF -> GET /media/shots/<key>/full: a 2560x1600
// WebP with no metadata
export const shots = withImageRendition({
	format: 'webp',
	full: { fit: 'inside', maxSide: 2560 },
});
// beside squares: withImageRendition({ sizes: [256], full: { fit: 'inside', maxSide: 1600 } })
```

`crop` and `minSide` apply to the squares only; `full` is made from the whole
picture. A `maxSide` that is not a whole number from 1 to 8192, or a `fit`
other than `'inside'`, is a `TypeError` at declaration.

### Cropping at upload

By default the square is the centre of the short side. `crop: 'query'` lets
the caller choose it: the upload's `?x=&y=&size=` (pixels of the picture as a
person sees it, after EXIF rotation) are the square's corner and side. None of
the three means the centred default. A function of the request does the same
from anything else:

```ts
import { withImageRendition } from '@softistx/alxia-media/image';

export const fromQuery = withImageRendition({ sizes: [256, 64], crop: 'query' });
// PUT /media/avatars?x=10&y=20&size=300

export const fromHeader = withImageRendition({
	sizes: [256, 64],
	crop: (request) => {
		const [x, y, size] = (request.headers.get('x-crop') ?? '').split(',').map(Number);
		return size === undefined ? undefined : { x: x ?? 0, y: y ?? 0, size };
	},
});
```

A crop that is missing a value, is not whole numbers of 0 or more, or does not
fit the picture is refused `400 invalid_crop`, and nothing stays stored. Without
`crop` a query is ignored.

### Renditions only

`keepOriginal: false` on the kind stores the sizes and never the upload: the
body is held in memory (up to `maxBytes`), made into its renditions and
dropped, so the original's EXIF and GPS data never reach the bucket.
`GET /media/<kind>/<key>` is a `404`; only the sizes are served. Combine it
with `withImageRendition`:

```ts
import { defineMediaKind } from '@softistx/alxia-media';
import { withImageRendition } from '@softistx/alxia-media/image';

export const avatars = defineMediaKind({
	name: 'avatars',
	accept: ['image/png', 'image/jpeg'],
	maxBytes: 4 * 1024 * 1024,
	authorizeWrite: () => true,
	public: true,
	keepOriginal: false,
	...withImageRendition({ sizes: [256, 64], crop: 'query' }),
});
```

Memory is the whole upload at once, as a picture's decode already needs;
bound it with `maxBytes`. Without `renditions` the kind throws at
declaration, since nothing would be stored.

#### One kind for pictures and PDFs

A list of types keeps the original of those types only. Pictures are made
into their sizes and dropped; the PDF is stored as it is, and no size is made
of it:

```ts
export const attachments = defineMediaKind({
	name: 'attachments',
	accept: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
	maxBytes: 8 * 1024 * 1024,
	authorizeWrite: () => true,
	public: true,
	keepOriginal: ['application/pdf'],
	attachment: ['application/pdf'], // the PDF is always a download
	...withImageRendition({ sizes: [256], enlarge: false }),
});
```

`renditions` is run on the accepted types the list leaves out; list
`renditionTypes` to run it on others too. Every accepted type must be kept or
rendered, or `defineMediaKind` throws, since an upload of it would store
nothing.

### Refusals

| what | answer |
| --- | --- |
| the bytes are not a picture it decodes, or are damaged | `422 unprocessable`, `reason: 'decode'` |
| smaller than `minSide` | `422 unprocessable`, `reason: 'dimensions'`, `min` (the smallest side, in pixels) |
| a `crop` that does not fit the picture | `400 invalid_crop` |
| more pixels than `maxPixels` | `422 unprocessable`, `reason: 'pixels'` |
| a GIF, an AVIF, a HEIC on Linux | `415 unsupported_type` |

In every case the original and any size already stored are removed, so the
key is never seen. Keep `accept` to `image/png`, `image/jpeg` and `image/webp`.

### Memory

A picture is held in memory while it is decoded: up to `maxBytes`, plus about
four bytes per pixel. `concurrency` (2 by default) is how many decode at once
per kind; lower `maxPixels` to bound the worst case. See `@softistx/image`'s
own documentation for measured figures.

### Renditions of your own

`renditions` is a plain kind option: `{ types, make }`, where `make` is given
the stored file (`{ key, contentType, bytes, request }`, `request` being the
upload's: read a crop or the caller from it) and returns
`{ size, contentType, bytes }` for sizes the kind lists, in types `types`
lists. A `MediaRefusal` it throws answers the upload; any other error is a
`500`. Either way the file is removed. A refusal may carry `params` and `min`
(`new MediaRefusal('unprocessable', { reason: 'dimensions', min: 256 })`),
answered beside the code.

```ts
import { defineMediaKind, MediaRefusal } from '@softistx/alxia-media';

export const transcripts = defineMediaKind({
	name: 'transcripts',
	accept: ['application/pdf'],
	maxBytes: 10 * 1024 * 1024,
	authorizeWrite: () => true,
	authorizeRead: () => true,
	sizes: ['text'],
	renditions: {
		types: ['text/plain'],
		make: async ({ bytes }) => {
			const text = await extractText(bytes);
			if (text === '') throw new MediaRefusal('unprocessable', { reason: 'empty' });
			return [{ size: 'text', contentType: 'text/plain', bytes: new TextEncoder().encode(text) }];
		},
	},
});

declare function extractText(pdf: Uint8Array): Promise<string>;
```

## Keys and refusals in your own code

The package exports what your code needs to handle keys and refusals without
parsing a response:

```ts
import {
	isMediaKey,
	isMediaRefusal,
	MEDIA_REFUSAL_STATUS,
	newMediaKey,
} from '@softistx/alxia-media';

const key = newMediaKey(); // a lower-case UUID: what a record keeps
isMediaKey(key); // true; a path segment that is not a key is a 404 before your code runs

function statusOf(error: unknown): number | undefined {
	// whichever copy of the package threw it
	return isMediaRefusal(error) ? MEDIA_REFUSAL_STATUS[error.code] : undefined;
}
```

A kind that takes both sniffable types and types with no signature (the office
formats docx, xlsx, pptx, odt, ods, odp are zip containers this package does
not recognise) sets `sniff: 'known'`: the PDF is still refused when its first
bytes are an HTML page, and the office file is stored as declared.

```ts
const documents = defineMediaKind({
	name: 'documents',
	accept: [
		'application/pdf',
		'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	],
	sniff: 'known',
	maxBytes: 10 * 1024 * 1024,
	authorizeWrite: () => true,
	public: true,
});
```

### Any content type

A general-purpose file manager sets `accept: '*'`: any well-formed type is
stored (none declared is stored as `application/octet-stream`), a type with a
known signature is still checked against its first bytes (`sniff: false`
checks none), and any other is stored as declared. On the way out only the
types this package can sniff (raster images, audio, video, PDF) and
`text/plain` are served in the page, by exact name; everything else, HTML, SVG
and every `+xml` type included, is `application/octet-stream` with
`Content-Disposition: attachment`, under the same `nosniff` and sandbox CSP.
Such a kind takes no `renditions`, but it can declare `sizes` that your own code writes (next section). A body with no `Content-Length`
is held in memory up to `maxBytes`: see "Uploads: memory and deadlines", and
send the length.

```ts
const files = defineMediaKind({
	name: 'files',
	accept: '*',
	maxBytes: 95 * 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer !== null,
	authorizeRead: ({ viewer }) => viewer !== null,
});
```

A type taken unverified is only as safe as its serving headers (`nosniff`,
sandbox CSP, `Content-Disposition`); keep such a kind to files you do not
render inline.

`MEDIA_SIGNATURES` is the list of content types the `sniff` check knows, each
with its signature test: read it to see what a kind may `accept` with `sniff`
on (a type not in it needs `sniff: 'known'` or `sniff: false`). `MediaKindInput` types the object
`defineMediaKind` takes, `MediaRoutesOptions` the options of `mediaRoutes`,
`MediaBucket` the bucket it takes (which your own tests can fake), and
`MediaContext` what the callbacks receive.

**Kinds that need different context.** `mediaRoutes([a, b], …)` infers one
`Requires` from the array: two kinds whose `Requires` differ do not compile in
one call. Mount one `mediaRoutes` call per `Requires` (each can use the same
`bucket` and a different `prefix`, or the same prefix and different kinds).


### Sizes your own worker writes

Previews of a file whose type the package cannot make (a PDF's first page, a
video poster) are made by your own code, after the upload. Declare the names
alone, on any kind, `accept: '*'` included, with no `renditions`:

```ts
import { defineMediaKind, mediaPlace } from '@softistx/alxia-media';

const files = defineMediaKind({
	name: 'files',
	accept: '*',
	sizes: ['thumb', 'preview'],
	maxBytes: 95 * 1024 * 1024,
	authorizeWrite: ({ viewer }) => viewer !== null,
	authorizeRead: ({ viewer }) => viewer !== null,
	authorizeDelete: ({ viewer }) => viewer !== null,
});

// a background worker, once it has made the picture
const place = mediaPlace('files', prefix); // the `keyPrefix` of mediaRoutes, '' without one
await bucket.put({ key: place(key, 'thumb') }, thumbWebp, { type: 'image/webp' });
```

`GET <prefix>/files/<key>/thumb` then streams that object:

- `authorizeRead` and `cacheControl` are the original's;
- `Content-Type` and `ETag` are the stored object's (a type the package serves
  inline, such as `image/webp`; any other is a download);
- a declared size nobody wrote yet, and a size not declared, are `404`;
- `DELETE` of the original deletes the declared sizes too.

A key is fresh per upload, so a size is written once. If a worker rewrites one,
give the kind `cacheControl: 'private, no-cache'`: the default year of
`immutable` caching would keep the old bytes in browsers.

## Testing

`@softistx/s3/testing` starts SeaweedFS with no Docker. Specs then see real
signatures, real `Range` handling and real refusals:

```ts
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { defineMediaKind, mediaRoutes } from '@softistx/alxia-media';
import { bindBucket, defineBucket } from '@softistx/s3';
import { startTestS3, type TestS3 } from '@softistx/s3/testing';

let s3: TestS3;

beforeAll(async () => {
	s3 = await startTestS3();
	await s3.createBucket('media-test');
}, 120_000);
afterAll(() => s3.stop());

test('an upload comes back by its key', async () => {
	const bucket = bindBucket(
		defineBucket({ bucket: 'media-test', key: (p: { key: string }) => p.key }),
		s3.options,
	);
	const notes = defineMediaKind({
		name: 'notes',
		accept: ['application/pdf'],
		maxBytes: 1024,
		authorizeWrite: () => true,
		authorizeRead: () => true,
	});
	const app = alxia().plugin(mediaRoutes([notes], { bucket }));

	const body = new TextEncoder().encode('%PDF-1.7 hello');
	const put = await app.request('/media/notes', {
		method: 'PUT',
		body,
		// a server sets it from the wire; an in-process Request has none
		headers: { 'content-type': 'application/pdf', 'content-length': String(body.length) },
	});
	const { key } = (await put.json()) as { key: string };

	const get = await app.request(`/media/notes/${key}`);
	expect(await get.text()).toBe('%PDF-1.7 hello');
});
```

The first run downloads the SeaweedFS binary once (give `beforeAll` a long
timeout); cache `~/.cache/nxgt/seaweedfs` in CI.

A body built in a spec has no `Content-Length` unless you set it: without it
the upload takes the chunked path (held in memory up to `maxBytes`), not the
streamed one.
