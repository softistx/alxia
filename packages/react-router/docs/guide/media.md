# Media through the BFF

A browser never talks to the API for a file, nor to the bucket. It asks your
app, which relays to the API's [`@softistx/alxia-media`](https://github.com/softistx/alxia/blob/develop/packages/media/docs/guide.md)
routes. `@softistx/alxia-react-router/media` is that relay: one resource route,
mounted at `/media/*`, for uploads, reads and deletes.

It imports nothing (web APIs only), so it adds no peer.

## Mount it

```ts
// app/routes.ts
import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
	route('media/*', 'routes/media.ts'),
] satisfies RouteConfig;
```

```ts
// app/routes/media.ts
import { proxyMediaRead, proxyMediaWrite, type MediaProxyOptions } from '@softistx/alxia-react-router/media';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

declare function sessionToken(request: Request): string | null;

const options: MediaProxyOptions = {
	api: 'https://api.internal:3000',
	// the kinds the API declares, with the maxBytes of each
	kinds: { 'question-files': { maxBytes: 10 * 1024 * 1024 }, avatars: { maxBytes: 512 * 1024 } },
	getToken: (request) => sessionToken(request),
	headers: { 'x-client': 'web', 'x-proxy-secret': process.env.API_PROXY_SECRET },
};

export const loader = (args: LoaderFunctionArgs) => proxyMediaRead(args, options);
export const action = (args: ActionFunctionArgs) => proxyMediaWrite(args, options);
```

`loader` serves `GET` and `HEAD`, `action` serves `PUT` and `DELETE`.

| option | |
| --- | --- |
| `api` | the API's origin (a path in it is ignored: use `apiPrefix`) |
| `kinds` | each kind the browser may reach, with its `maxBytes`. Another kind is a 404 |
| `getToken` | the session's token, from the request. Required for a write (401 without, unless `anonymous`); a read goes on without it, since a public kind needs none |
| `headers` | extra headers for the API (client name, proxy secret, `X-Forwarded-For`), fixed or built from the request and the route's `context` and `params`. They reach the API only, as written; `Authorization` is replaced by the session's Bearer when there is one |
| `origin` | the app's own origin for the cross-site check; the request's by default |
| `prefix` | where the route is mounted on the app, `/media` by default |
| `apiPrefix` | where `mediaRoutes` is mounted on the API; the same as `prefix` by default |
| `fetch` | the `fetch` used upstream; the global `fetch` by default |
| `timeout` | milliseconds the API has to send its response's headers, `60000` by default; past it, a 504 and the upstream request is aborted. `Infinity` sets no deadline; `0`, a negative number, `NaN` or more than `2147483647` is a 500 `proxy_misconfigured`. The timer stops when the headers arrive, so a long download still streams. An upload is answered after its body: raise it for large files |
| `allowUnsized` | `false` by default: a `PUT` with no `Content-Length` is a 411. `true` lets it go on, the API capping it (and holding it in memory) |
| `onRefusal` | words every answer of 400 and above, the proxy's and the API's: see [Wording the answers](#wording-the-answers) |
| `onSuccess` | shapes the API's 2xx JSON answer to a `PUT` or `DELETE` |
| `forwardQuery` | the query parameters that go to the API: a list of names, or `true`. None by default: see [The query string](#the-query-string) |
| `requireHeaders` | headers a write must carry, name to exact value; a missing one is a 403 `header_required`: see [Requiring a header](#requiring-a-header) |
| `anonymous` | `false` by default. `true` relays a `PUT` or `DELETE` that has no token, with no Bearer: see [Writing without a session](#writing-without-a-session) |

## What it does

- **Same-site only.** A request with a foreign `Origin` or a `Sec-Fetch-Site`
  other than `same-origin` / `none` is a 403, before the API is called.
- **The path is checked.** Only `<prefix>/<kind>` (PUT), `<prefix>/<kind>/<key>`
  (GET, HEAD, DELETE) and `<prefix>/<kind>/<key>/<size>` (GET, HEAD) go up: the
  kind must be in `kinds`, the key a UUID, the size a word. Anything else is a
  404 and the API is not called.
- **Credentials.** The API receives `Authorization: Bearer <session token>` and
  your `headers`. The browser's `Cookie`, `Authorization` and `X-API-Key` never
  go, and neither does any other header than the ones below.
- **Reads.** `Range`, `If-None-Match`, `If-Range` and `Accept` go up. The
  status (`200`, `206`, `304`, `404`, `416`, ...) comes back with an allowlist
  of the API's headers: `Content-Type`, `Content-Length`, `Content-Range`,
  `Accept-Ranges`, `ETag`, `Last-Modified`, `Cache-Control`,
  `Content-Disposition`, `X-Content-Type-Options`,
  `Cross-Origin-Resource-Policy`, `Content-Security-Policy`, `Retry-After`
  and `Vary`. Everything else (`Set-Cookie`, `WWW-Authenticate`, `Alt-Svc`,
  `Access-Control-*`, `Server`, `Link`, `Content-Location`) stays behind. The
  body is streamed, never held.
- **Uploads.** `Content-Type` and `Content-Length` go up with the body, streamed
  both ways. A `PUT` with no `Content-Length` (a chunked body) is a 411
  `length_required`, so the size is checked before a byte is sent; a `File` or
  `Blob` body declares its length. `allowUnsized: true` lets one go on, the API
  capping it, at the price of holding it in memory. A declared length over the
  kind's `maxBytes` is a 413 before the API is called. The API's answer, `{ key,
  contentType, size }` or a 400, 403, 408, 413, 415, 422, 429 or 503, comes
  back unchanged.
- **A deadline.** The API has `timeout` to send its headers; the same abort
  cuts the upstream request when the client leaves.
- **Its own refusals** have the API's shape, `{ "error": "<code>" }` plus
  extras (`limit` on a 413), with `Cache-Control: no-store`. They are always
  this JSON, even when the API answers its own refusals as `problem+json`
  (`errorFormat`): a client that reads both reads `error` first. The codes are
  [`@softistx/alxia-media`'s](https://github.com/softistx/alxia/blob/develop/packages/media/README.md#refusals)
  where the API has one (`not_found`, `too_large`, `size_mismatch` for a
  Content-Length that is not a number); these exist only at the proxy:

  | status | code | when |
  | --- | --- | --- |
  | 401 | `unauthenticated` | a write without a session, when `anonymous` is not set |
  | 403 | `forbidden` | a cross-site request |
  | 403 | `header_required` | a write lacking a header of `requireHeaders`, or carrying another value |
  | 405 | `method_not_allowed` | the wrong method for the function (`Allow` says which) |
  | 411 | `length_required` | a `PUT` without `Content-Length` |
  | 500 | `proxy_misconfigured` | `headers`, `getToken`, `onRefusal` or `onSuccess` threw, a header is invalid, or `timeout` is not `Infinity` or a number from 1 to 2147483647 |
  | 502 | `unavailable` | the API is unreachable, the request was aborted, or the API redirected |
  | 503 | `unavailable` | `getToken` threw a transient `OidcError`: the issuer cannot refresh the session's token, which is kept |
  | 504 | `unavailable` | the API sent no headers within `timeout` |

## Wording the answers

By default the API's body and status pass through and the proxy's refusals are
`{ "error": "<code>" }`. An app that answers in its own shape sets two hooks,
both optional, both after the API has answered (or the proxy has refused):

```ts
import type { MediaProxyOptions } from '@softistx/alxia-react-router/media';

declare function messageFor(code: string | undefined, request: Request): string;

export const options: Pick<MediaProxyOptions, 'onRefusal' | 'onSuccess'> = {
	// every answer of 400 and above, on reads and writes
	onRefusal: (refusal, request) => ({
		ok: false,
		error: messageFor(refusal.code, request), // e.g. in the viewer's language
	}),
	// the 2xx JSON of a PUT or DELETE
	onSuccess: ({ body }) => ({ ok: true, key: (body as { key: string }).key }),
};
```

`refusal` has `status`, `source` (`'proxy'` for the proxy's own codes,
`'api'` for the API's answer), `code` (the body's `error`, else the `code` of a
problem or of the first entry of `errors[]`), `body` (the parsed JSON, or
`undefined` when the API's was not JSON or over 64 KiB) and `headers`. A hook
returns a `Response` (sent as it is), data (sent as JSON with the same status;
refusals stay `no-store`) or `undefined` to keep the default. One that throws
is a 500 `proxy_misconfigured`.

Data returned for a 204 or 205 (`@softistx/alxia-media`'s `DELETE` answers 204) is sent
as a 200 JSON, since those statuses cannot carry a body; a `Response` you
return is sent as you built it. The hooks read at most 64 KiB of the API's JSON
body, counted as it streams (a chunked or compressed body has no usable
`Content-Length`): past that, `body` is `undefined`, and when the hook keeps the
default the whole answer still goes through, streamed.

A read's success is a streamed file and `onSuccess` never touches it. Both
hooks are off by default, so a route without them answers as before.

## The query string

`@softistx/alxia-media`'s own routes read no query parameter, so the proxy forwards none
by default: whatever a browser appends would otherwise reach the API's
middlewares (an app-level crop or resize step, say) unasked. `forwardQuery`
opts in, for writes and for reads alike (a rendition read may need its
parameters too):

```ts
const options = { forwardQuery: ['x', 'y', 'size'] }; // PUT /media/avatar?x=10&y=20&size=256
// forwardQuery: true sends every parameter
```

Names not listed are dropped; repeated names are kept in order. Prefer the
list: it keeps a parameter the API did not expect from reaching it.

## Requiring a header

Same-site checks pass a request that carries neither `Origin` nor
`Sec-Fetch-Site` (a script, `curl`). `requireHeaders` adds a check the page's
own code satisfies and a stray request does not:

```ts
const options = { requireHeaders: { 'x-example-client': 'example-ui' } };
```

On `PUT` and `DELETE`, a missing header or a different value (names compared
without case, values exactly) is a 403 `header_required` before the API is
called. Reads are not checked. It is a guard against stray writes, not a secret:
the page sends the value.

## Writing without a session

A public page may accept an upload that something other than a session
authorizes, such as a short-lived grant sent in a header. A read already goes on
without a token; a write is a 401 unless the route says `anonymous: true`:

```ts
import type { MediaProxyOptions } from '@softistx/alxia-react-router/media';

export const options: MediaProxyOptions = {
	api: 'https://api.internal:3000',
	kinds: { attachments: { maxBytes: 5 * 1024 * 1024 } },
	getToken: () => null,
	anonymous: true,
	// the browser's header reaches the API only if `headers` copies it
	headers: (request) => ({ 'x-upload-grant': request.headers.get('x-upload-grant') }),
};
```

- **The API must authorize the write.** The proxy no longer asks for anyone, on
  `PUT` and `DELETE` alike, for every kind in `kinds`. Give such a route its own
  `prefix` and only the kinds it serves.
- A request that does have a token still sends it as the Bearer.
- With no token the proxy adds no `Authorization`, and the browser's never goes;
  one your `headers` sets goes as written.
- The same-site check, `requireHeaders`, `kinds` and their `maxBytes`,
  `allowUnsized` and `timeout` apply as before. A `getToken` that throws is
  still a 500, or a 503 for a transient `OidcError`.

The page sends the grant with `uploadMedia(kind, file, { headers })`.

## From the page

`@softistx/alxia-react-router/media/client` is the page's side. It imports nothing and
uses only browser APIs, so it is safe in the client bundle (keep the proxy
functions out of client code: they belong to the resource route).

```tsx
import { MediaUploadError, uploadMedia } from '@softistx/alxia-react-router/media/client';

async function upload(
	file: File,
	onProgress: (percent: number) => void,
	signal: AbortSignal,
): Promise<string> {
	try {
		const stored = await uploadMedia('question-files', file, { onProgress, signal });
		return stored.key; // keep the key, not a URL
	} catch (error) {
		if (error instanceof MediaUploadError && error.reason === 'too_large') {
			throw new Error('This file is too large');
		}
		throw error;
	}
}

export const Picture = ({ fileKey }: { fileKey: string }) => (
	<img src={`/media/question-files/${fileKey}`} alt="" />
);
```

`upload` has the shape of an upload field's `onUpload(file, onProgress, signal)`.

`uploadMedia(kind, file, options)` sends `PUT <basePath>/<kind>` with the raw
file and its `Content-Type`, on `XMLHttpRequest` since `fetch` cannot report
upload progress.

| option | |
| --- | --- |
| `onProgress` | called with 0 to 100 as the body goes up, and with 100 once the file is stored |
| `signal` | aborts the request; an already aborted signal sends nothing |
| `basePath` | where the route is mounted, `/media` by default (the proxy's `prefix`) |
| `timeoutMs` | milliseconds the whole request may take; past it, reason `timeout`. None by default |
| `headers` | extra request headers, such as the one `requireHeaders` demands |
| `query` | query parameters added to the URL: `{ fx: 0.4, fy: 0.6 }` sends `PUT /media/<kind>?fx=0.4&fy=0.6`; `undefined` and `null` values are left out. The route passes them on with `forwardQuery` |

It resolves `{ key, contentType, size }` and rejects with a `MediaUploadError`:
`status` is the HTTP status (`0` when there was none), `code` the `error` of the
JSON refusal when there is one, `body` the whole JSON refusal (`undefined` when
the answer is no JSON object), `retryAfter` the seconds the answer's
`Retry-After` header asks to wait (whole seconds or an HTTP date; `undefined`
when absent or invalid), and `reason` one of:

| reason | when |
| --- | --- |
| `unauthenticated` | 401 |
| `forbidden` | 403 (cross-site, or `header_required`) |
| `length_required` | 411 |
| `too_large` | 413 |
| `type_refused` | 415 |
| `rate_limited` | 429 |
| `unavailable` | 502 or 503 |
| `timeout` | 504, or the request timed out |
| `failed` | any other refusal |
| `network` | the request got no answer |
| `invalid_response` | a 2xx whose body is not `{ key, contentType, size }` |
| `aborted` | the `signal` fired |

```ts
if (error instanceof MediaUploadError && error.reason === 'rate_limited') {
	const minutes = Math.ceil((error.retryAfter ?? 60) / 60);
	// "Patientez {minutes} minute(s)" in the page's language
}
```

The refusal's other fields stay in `body`, to say why a file was refused:

```ts
if (error instanceof MediaUploadError && error.status === 422) {
	const why = error.body?.reason; // the route's own words, e.g. "image too small"
}
```

Word the `reason` in the page's own language; a server-side `onRefusal` does
not change `reason`, which comes from the status.

The path is on your own origin, so `img-src 'self'` is enough in the CSP.

## Caching

The API sends `Cache-Control: private, max-age=31536000, immutable` for a
private file. The proxy passes it through, so **do not** list `/media` in a
middleware that sets `Cache-Control: no-store` on the app's responses (or
exempt it): a no-store there would turn off the browser's year-long cache.
The proxy's own refusals are `no-store`.

## Account pictures

`/media/<kind>/<key>` cannot carry `GET /media/accounts/:accountId/picture?v=` (its keys are one segment), so a Clavix account's picture has its own loader, `accountPictureRelay`. It pairs with `clavixPictureHandler` on the API ([Serving account pictures](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/account-pictures.md)); the path is the same on both.

```ts
// app/routes.ts: route('media/accounts/:accountId/picture', 'routes/account-picture.ts')
// app/routes/account-picture.ts
import { accountPictureRelay } from '@softistx/alxia-react-router/media';
import { redirect } from 'react-router';

declare function hasSession(request: Request): Promise<boolean>;
declare function signedRequest(upstream: Request, source: Request): Promise<Request>;

export const loader = accountPictureRelay({
	upstream: process.env.API_URL ?? 'http://localhost:3000',
	hasSession,
	signedOut: () => {
		throw redirect('/sign-in');
	},
	// Authorization: Bearer <token>, or DPoP <token> plus its proof for a DPoP-bound token.
	signRequest: (upstream, source) => signedRequest(upstream, source),
	headers: { 'x-client': 'my-ui' },
});
```

A DPoP sender that signs by method and URL, performs the fetch itself and retries on `use_dpop_nonce` passes `send` instead of `signRequest` (exactly one of the two; passing both or neither is a compile error):

```ts
declare function signSendAndRetry(upstream: Request, source: Request): Promise<Response>;

export const loader = accountPictureRelay({
	upstream: 'https://api.example.com',
	hasSession,
	signedOut: () => {
		throw redirect('/sign-in');
	},
	// Signs, sends, answers a nonce challenge and retries: returns the final Response.
	send: signSendAndRetry,
});
```

The relay filters that `Response` as before (status, allowed headers, streamed body; a 401 is `signedOut`, a redirect a 502). `send` replaces `fetch` too; the `timeout` aborts `upstream.signal`, which the sender should pass on to its own requests and retries.

In the page, build the `src` with `accountPictureUrl`, never by hand:

```tsx
import { accountPictureUrl } from '@softistx/alxia-react-router/media/client';

<Avatar src={accountPictureUrl(member.id, member.pictureVersion)} name={member.name} />;
```

What the loader does, in order:

1. `GET` and `HEAD` only (405); same-site only (403, `Origin` and `Sec-Fetch-Site`, `origin` option for the app's own).
2. The id (`[A-Za-z0-9_-]{1,64}`) and `v` (digits only, at most 13 so a date in milliseconds fits, 0 when absent) are checked, a bad one a 404, before the API is called.
3. No session (`hasSession` false), or a 401 from the API: `signedOut(request)` answers, returning or throwing the redirect.
4. `If-None-Match`, `Range`, `If-Range` and `Accept-Language` go up with your `headers`; `signRequest` signs the request, or `send` signs, sends and retries it (see [the Clavix BFF](https://github.com/softistx/alxia/blob/develop/packages/react-router/README.md) for a DPoP `fetch`).
5. The status (200, 304, 404, 503…) and the allowed headers (`ETag`, `Cache-Control`, `Content-Type`…) come back, the body streamed. An error status is `no-store`. A redirect from the API is a 502, never passed on.

Options: `upstream`, `hasSession`, `signedOut`, `signRequest` or `send` (exactly one), `headers`, `apiPath` (default `/media/accounts/:accountId/picture`), `origin`, `fetch` (with `signRequest` only), `timeout` (30 000). The same rule as above holds for the cache: do not set `no-store` on this path.
