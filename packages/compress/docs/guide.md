# Guide

This page covers what `compress()` compresses, what it leaves alone, how a
streamed body is flushed, the headers it writes, its options, and
`negotiate` on its own.

```ts
import { alxia } from '@softistx/alxia';
import { compress } from '@softistx/alxia-compress';

const app = alxia()
	.use(compress())
	.get('/report', ({ reply }) => reply(200, { rows: Array.from({ length: 500 }, (_, i) => ({ i })) }));

app.listen(3000);
```

A client sending `Accept-Encoding: gzip, br, zstd` receives the JSON as
zstd; one sending `gzip` receives gzip; one sending nothing receives it as
it is.

## Signatures

```ts
type Encoding = 'zstd' | 'br' | 'gzip' | 'deflate';

interface CompressOptions {
	readonly encodings?: readonly Encoding[];
	readonly threshold?: number;
	readonly compressible?: (type: string) => boolean;
}

function compress(options?: CompressOptions): Middleware<Empty, Promise<Response>>;

function negotiate(accept: string | null, offered: readonly Encoding[]): Encoding | undefined;
```

`compress` returns a middleware from `@softistx/alxia`, for `app.use`. It waits
for the rest of the chain, then answers the response compressed, and adds
nothing to the context: routes and replies are the same with or without it.
It sees every response that comes back through it: the routes declared
after it, and a request no route matches (a 404, a 405), an error's reply
included. A route declared before it is not compressed.

## Options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `encodings` | `readonly Encoding[]` | `['zstd', 'br', 'gzip', 'deflate']` | the encodings offered, in the server's order of preference |
| `threshold` | `number` | `1024` | a body whose `Content-Length` is under this many bytes is sent as it is |
| `compressible` | `(type: string) => boolean` | text, JSON, JavaScript, XML, SVG | whether a response's `Content-Type` is worth compressing |

### `encodings`

The client's `q` values decide first; among encodings the client weighs
equally, the first in `encodings` wins. Leave out what you do not want to
spend CPU on:

```ts
app.use(compress({ encodings: ['br', 'gzip'] }));
```

| `Accept-Encoding` | `encodings` | Sent |
| --- | --- | --- |
| `gzip, deflate, br, zstd` | default | `zstd` |
| `gzip, br` | `['br', 'gzip']` | `br` |
| `gzip, br` | `['gzip', 'br']` | `gzip` |
| `gzip;q=1, br;q=0.8` | `['br', 'gzip']` | `gzip`: the client prefers it |
| `zstd` | `['br', 'gzip']` | nothing: not offered |
| `identity`, or no header | any | nothing |

A body with a `Content-Length` goes through the runtime's
`CompressionStream` for `zstd`, `gzip` and `deflate`, and through
`node:zlib`'s `createBrotliCompress` for `br`, at quality 4, not zlib's
default of 11. A body with none goes through `node:zlib` in all four, which
can flush: see [Streamed bodies](#streamed-bodies). Quality 11 is meant for
compressing once, ahead of time: paid on every request, it costs many
times gzip's CPU for a few percent, while 4 is still smaller than gzip at
about its speed. None of the codecs' levels is an option. For the smallest
static assets, let the build write `.br` and `.gz` copies at the highest
level and serve them with `static`'s
[`precompressed`](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/static-files.md#options)
option; the middleware leaves them alone. An empty list never compresses.

### `threshold`

Read from the response's `Content-Length`. A JSON or string reply has one
when the middleware sees it, and so does a binary one — a `Blob`, a `Bun.file(…)`,
what `static` and `file` serve, an `ArrayBuffer` or a typed array. A
`ReadableStream` does not: its size is unknown until it ends, and **a body
with no `Content-Length` is compressed whatever its size**:

```ts
app.use(compress({ threshold: 2048 }));
// reply(200, 'x'.repeat(1500))          → sent as it is: 1500 < 2048
// reply(200, { text: 'alxia '.repeat(1000) }) → compressed: 6011 bytes
// static('/s', '.') for a 117-byte file → sent as it is: 117 < 2048
// reply(200, readableStreamOfTwoBytes)  → compressed: no Content-Length
```

`threshold: 0` compresses every compressible body.

### `compressible`

Called with the response's `Content-Type` as it is, parameters included
(`text/plain;charset=utf-8`), or `''` when there is none. The default
accepts:

| Accepted | Examples |
| --- | --- |
| any `text/*` except `text/event-stream` | `text/html`, `text/css`, `text/csv`, `text/markdown` |
| `application/json`, `application/javascript`, `application/xml`, and their `+suffix` forms | `application/problem+json`, `application/ld+json`, `application/atom+xml` |
| `image/svg+xml` | |

Anything else — images, video, fonts, archives, `application/octet-stream`,
`application/wasm` — is sent as it is. To add a type, keep the default's
test and extend it:

```ts
const defaults = /^(text\/(?!event-stream)|application\/(.+\+)?(json|javascript|xml)|image\/svg\+xml)/i;

app.use(
	compress({
		compressible: (type) => defaults.test(type) || type.startsWith('application/wasm'),
	}),
);
```

The default leaves `text/event-stream` out: events are small, and a
compressed one saves little. A function that answers `true` for it
compresses event streams too, and each event still leaves as it is sent:
see [Streamed bodies](#streamed-bodies).

## What is never compressed

Whatever `compressible` says, a response is sent as it is when:

| Condition | Why |
| --- | --- |
| it has no body | nothing to compress |
| the request is a `HEAD` | it has no body to send |
| its status is 204, 206 or 304 | no body, or a byte range of the uncompressed one |
| it already has a `Content-Encoding` | a precompressed file from `static(…, { precompressed })`, or a body a handler encoded |
| its `Cache-Control` holds `no-transform` | the sender asked for its bytes to be kept |
| its `Content-Length` is under `threshold` | the gain would be smaller than the headers |
| the client accepts none of `encodings` | |

## Streamed bodies

A body with no `Content-Length` when the middleware sees it — a `ReadableStream`, a
page rendered by `renderToReadableStream`, an event stream that
`compressible` lets in — is flushed as it comes. After the chunks the
source yields in one turn of the event loop, the codec is flushed
(`Z_SYNC_FLUSH` for gzip and deflate, `BROTLI_OPERATION_FLUSH` for br,
`ZSTD_e_flush` for zstd), and the bytes so far leave, decodable on their
own. Without it, a codec holds its input until a block fills or the stream
ends, and a page's shell would reach the browser only with its last
deferred part.

```ts
import { alxia } from '@softistx/alxia';
import { compress } from '@softistx/alxia-compress';

const encoder = new TextEncoder();
const app = alxia()
	.use(compress())
	.get('/page', ({ reply }) =>
		reply(
			200,
			new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(encoder.encode('<!DOCTYPE html><html><body><main>…the shell…'));
					setTimeout(() => {
						controller.enqueue(encoder.encode('…the deferred part…</main></body></html>'));
						controller.close();
					}, 300);
				},
			}),
			{ headers: { 'content-type': 'text/html;charset=utf-8' } },
		),
	);
// gzip, br, zstd and deflate alike: the shell arrives in about 1 ms,
// the rest at 300 ms.
```

**What it costs.** The chunks of one turn share one flush, so a renderer
that writes its shell as many small chunks at once pays for one flush, not
for each. On a 41 KB streamed page of 308 chunks written in three turns,
the flushed output was within 2% of the same page compressed whole, in all
four encodings. A source that yields each small chunk in a turn of its own
pays a flush per chunk: the same page, one chunk per turn, came out 56%
larger in gzip and deflate and 89–94% larger in br and zstd. A source
yielding a row at a time can batch its rows before it yields them.

**What keeps today's path.** A body with a `Content-Length` — a string, a
JSON reply, a `Blob`, a file — is compressed whole, unflushed, through the
codecs listed under [`encodings`](#encodings): its bytes are the same as
before streams were flushed.

**Errors and cancellation.** A source that fails errors the compressed
body after what it had already sent: through `listen`, the connection is
closed with the response cut short. A client that goes away cancels the
source, as it would without compression, and the codec is released.

To assert in a spec that a stream is flushed, read the body as it comes
and decode what arrived before the source's pause, with the flush mode as
`finishFlush`:

```ts
import { expect, test } from 'bun:test';
import { constants, gunzipSync } from 'node:zlib';

test('the shell leaves before the stream ends', async () => {
	const since = performance.now();
	const response = await app.request('/page', { headers: { 'accept-encoding': 'gzip' } });
	const early: Uint8Array[] = [];
	for await (const chunk of response.body ?? []) {
		if (performance.now() - since < 150) early.push(chunk);
	}
	const shell = gunzipSync(Buffer.concat(early), { finishFlush: constants.Z_SYNC_FLUSH });
	expect(shell.toString()).toBe('<!DOCTYPE html><html><body><main>…the shell…');
});
```

## The headers it writes

On a compressed response:

| Header | What happens |
| --- | --- |
| `Content-Encoding` | set to the encoding chosen |
| `Content-Length` | removed: the body is streamed, its final size unknown |
| `Accept-Ranges` | removed: a range of the encoded body is not a range of the file |
| `ETag` | a strong one (`"v1"`) becomes weak (`W/"v1"`); a weak one is kept |
| `Vary` | `Accept-Encoding` added |

The status and status text are kept. `Vary: Accept-Encoding` is added to
**every** response whose type is compressible, compressed or not — a small
one, a 404, a `HEAD` — so a cache never serves the compressed body to a
client that did not ask for it. An existing `Vary` keeps its names, and
`Vary: *` is left as it is.

The weak `ETag` comes back in `If-None-Match` as `W/"v1"`; compare it
weakly:

```ts
app.get('/doc', ({ request, reply }) => {
	const etag = '"v1"';
	const match = request.headers.get('if-none-match')?.replace(/^W\//, '');
	return match === etag ? reply(304) : reply(200, document, { headers: { etag } });
});
```

## Order with other middlewares

Middlewares nest: the first `use` is the outermost. On the way out, a
middleware sees the response the ones after it returned. So `compress()`
reads the headers as the middlewares **after** it left them, and the ones
**before** it see the compressed response.

```ts
import { alxia, defineMiddleware, settle, withHeaders } from '@softistx/alxia';
import { compress } from '@softistx/alxia-compress';

// after compress(): its Cache-Control is read when compress() decides
const noTransformRaw = defineMiddleware(async (ctx, next) => {
	const response = await settle(ctx, next());
	return new URL(ctx.request.url).pathname.startsWith('/raw/')
		? withHeaders(response, (headers) => headers.set('cache-control', 'no-transform'))
		: response;
});

// before compress(): sees Content-Encoding, and no Content-Length on a compressed body
const log = defineMiddleware(async (ctx, next) => {
	const response = await settle(ctx, next());
	console.log(ctx.request.method, ctx.request.url, response.status, response.headers.get('content-encoding') ?? 'identity');
	return response;
});

const app = alxia()
	.use(log)
	.use(compress())
	.use(noTransformRaw);
```

Declare `compress()` before every middleware that sets `Content-Type`,
`Cache-Control` or `Content-Encoding` on the way out, and after every one
that logs or measures what is sent (`logger()`, `secureHeaders()`, `cors()`).
`settle(ctx, next())` makes a middleware see the final response, a 404's
or an error's included; see
[Middlewares](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/middleware.md).

## A realistic app

An API, a built front end whose bundler already wrote `.br` and `.gz`
copies, and an event stream — compressed where it pays, and nowhere else:

```ts
import { alxia, eventStream, responds } from '@softistx/alxia';
import { compress } from '@softistx/alxia-compress';
import { z } from 'zod';

const Tick = z.object({ at: z.number() });

const app = alxia()
	.use(compress({ encodings: ['zstd', 'br', 'gzip'] }))
	.get('/api/products', ({ reply }) => reply(200, products))  // JSON: compressed over 1 KiB
	.get('/api/ticks', responds({ 200: eventStream(Tick) }), ({ reply }) =>
		reply(
			200,
			(async function* () {
				yield { at: Date.now() };                         // text/event-stream: left alone by default
			})(),
		),
	)
	.static('/', './dist', {
		fallback: 'index.html',
		precompressed: ['br', 'gzip'],                         // app.js.br is served as it is
	});

app.listen(3000);
```

A file `static` serves without a precompressed copy — `index.html`, an SVG
— is compressed on the fly when it is at least
[`threshold`](#threshold) bytes, and sent without `Accept-Ranges`; one
with a copy keeps its `Content-Encoding` and is left alone; a range
request answered 206 is never compressed.

## Testing it

`app.request` runs the app in process, so the encoding can be asserted and
the body decoded with `node:zlib`:

```ts
import { expect, test } from 'bun:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { alxia } from '@softistx/alxia';
import { compress } from '@softistx/alxia-compress';

const big = 'alxia '.repeat(1000);
const app = alxia()
	.use(compress())
	.get('/big', ({ reply }) => reply(200, { text: big }));

const get = (encoding: string) => app.request('/big', { headers: { 'accept-encoding': encoding } });

test('gzip, then Brotli when the client prefers it', async () => {
	const gzip = await get('gzip');
	expect(gzip.headers.get('content-encoding')).toBe('gzip');
	expect(gzip.headers.get('vary')).toBe('Accept-Encoding');
	expect(JSON.parse(gunzipSync(new Uint8Array(await gzip.arrayBuffer())).toString()).text).toBe(big);

	const br = await get('gzip;q=0.5, br');
	expect(br.headers.get('content-encoding')).toBe('br');
	expect(JSON.parse(brotliDecompressSync(new Uint8Array(await br.arrayBuffer())).toString()).text).toBe(big);
});

test('identity only: sent as it is', async () => {
	expect((await get('identity')).headers.get('content-encoding')).toBeNull();
});
```

## `negotiate(accept, offered)`

The choice `compress()` makes, exported for a handler or a middleware that
encodes on its own — a file it caches per encoding, a proxy:

```ts
import { negotiate } from '@softistx/alxia-compress';

negotiate('gzip, deflate, br, zstd', ['zstd', 'br', 'gzip']); // 'zstd'
negotiate('gzip;q=1, br;q=0.8', ['br', 'gzip']);              // 'gzip'
negotiate('*', ['gzip']);                                     // 'gzip'
negotiate('*, gzip;q=0', ['gzip', 'br']);                     // 'br'
negotiate('br;q=0', ['br']);                                  // undefined
negotiate('identity', ['gzip']);                              // undefined
negotiate(null, ['gzip']);                                    // undefined
```

- `accept` is the raw `Accept-Encoding`, or `null` when the request has
  none: `request.headers.get('accept-encoding')`.
- Names are compared case-insensitively. A missing `q` is 1; a `q` that is
  not a number is 0.
- `*` stands for every encoding the header does not name; an encoding named
  with `q=0` is refused even under `*`.
- The highest `q` wins; on a tie, the first in `offered`.
- `undefined` means send the body as it is.

Something not behaving as described here: see
[Troubleshooting](troubleshooting.md).
