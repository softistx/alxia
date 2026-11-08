# Media through the BFF

A browser never talks to the API for a file, nor to the bucket. It asks your
app, which relays to the API's [`@alxia/media`](../../../media/docs/guide.md)
routes. `@alxia/react-router/media` is that relay: one resource route,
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
import { proxyMediaRead, proxyMediaWrite, type MediaProxyOptions } from '@alxia/react-router/media';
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
| `getToken` | the session's token, from the request. Required for a write (401 without); a read goes on without it, since a public kind needs none |
| `headers` | extra headers for the API (client name, proxy secret, `X-Forwarded-For`), fixed or built from the request and the route's `context` and `params`. They reach the API only, as written; `Authorization` is replaced by the session's Bearer when there is one |
| `origin` | the app's own origin for the cross-site check; the request's by default |
| `prefix` | where the route is mounted on the app, `/media` by default |
| `apiPrefix` | where `mediaRoutes` is mounted on the API; the same as `prefix` by default |
| `fetch` | the `fetch` used upstream |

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
  status (`200`, `206`, `304`, `404`, `416`, ...) and every header come back as
  they are (`Content-Range`, `Accept-Ranges`, `ETag`, `Cache-Control`,
  `X-Content-Type-Options`, `Cross-Origin-Resource-Policy`,
  `Content-Security-Policy`, `Content-Disposition`), except `Set-Cookie` and
  hop-by-hop headers. The body is streamed, never held.
- **Uploads.** `Content-Type` and `Content-Length` go up with the body, streamed
  both ways. A declared length over the kind's `maxBytes` is a 413 before the
  API is called. A body with no declared length is forwarded and the API caps
  it, but it holds it in memory: send `Content-Length` (a `File` or `Blob` body
  does). The API's answer, `{ key, contentType, size }` or a 400, 403, 408, 413,
  415, 422, 429 or 503, comes back unchanged.
- **Its own refusals** are JSON `{ code, message }` with `Cache-Control:
  no-store`: 400 (bad length), 401, 403, 404, 405, 413, 500 (a `headers`
  function that throws) and 502 (API unreachable).

## From the page

```tsx
async function upload(file: File): Promise<string> {
	const response = await fetch('/media/question-files', {
		method: 'PUT',
		headers: { 'content-type': file.type },
		body: file,
	});
	if (!response.ok) throw new Error(`upload refused: ${response.status}`);
	return ((await response.json()) as { key: string }).key; // keep the key, not a URL
}

export const Picture = ({ fileKey }: { fileKey: string }) => (
	<img src={`/media/question-files/${fileKey}`} alt="" />
);
```

The path is on your own origin, so `img-src 'self'` is enough in the CSP.

## Caching

The API sends `Cache-Control: private, max-age=31536000, immutable` for a
private file. The proxy passes it through, so **do not** list `/media` in a
middleware that sets `Cache-Control: no-store` on the app's responses (or
exempt it): a no-store there would turn off the browser's year-long cache.
The proxy's own refusals are `no-store`.
