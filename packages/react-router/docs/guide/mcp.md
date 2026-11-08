# MCP and OAuth through the BFF

An MCP client (an assistant's connector) talks to one origin: your app's. The
app is a BFF, so it relays the API's MCP server and OAuth endpoints instead of
exposing the API itself. `@alxia/react-router/mcp` is that relay.

It imports `@alxia/proxy`, an optional peer of the package that your app
installs (`bun add @alxia/proxy`) and, for types only, `@alxia/core`.

## Relay the endpoints

`mcpRelay` returns a plugin for `beforeAll`, so it runs before the client's
files, your middlewares and the pages:

```ts
// app/server.ts
import { createServer } from '@alxia/react-router';
import { mcpRelay } from '@alxia/react-router/mcp';

export default createServer({
	beforeAll: (app) =>
		app.plugin(
			mcpRelay({
				api: 'https://api.internal:3000',
				secret: { header: 'x-app-proxy-secret', value: process.env.API_PROXY_SECRET ?? '' },
				timeout: 60_000,
			}),
		),
});
```

| option | |
| --- | --- |
| `api` | the API's origin, an absolute `http://` or `https://` URL. Anything else throws a `TypeError` when the server is declared |
| `secret` | `{ header, value }`: the header the API checks to trust the client address you forward, and its value. Set on every relayed request |
| `timeout` | milliseconds the API has to send its response's headers; 60 000 by default. Past it, a 504. A positive number, else a `TypeError` |

## The paths

Exactly these, whatever the method:

- `/mcp`
- `/.well-known/oauth-authorization-server`
- `/.well-known/oauth-protected-resource/mcp`
- `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`

`/oauth/consent` is a page of your app (see [the consent screen](oauth.md)) and
is **not** relayed. Neither is any other path (`/mcp/`, `/mcp/x`,
`/oauth/other`): they fall through to your routes.

## What the API receives

- `Authorization`, `Origin`, the method, the path, the query and the body, as
  the client sent them.
- No `Cookie`. The relay never reads your session and **never adds a session
  Bearer**: an MCP client authenticates with its own OAuth token, and a
  browser's session must not stand in for it.
- `X-Forwarded-For` is the client address the app resolved (`ctx.ip`), set,
  never appended to a copy the client sent: the API keys its rate limits on the
  left-most entry. Behind a proxy, give `createServer({ proxy })` the
  `trustProxy` that tells the app who the client is; without it `ctx.ip` is the
  proxy's address.
- The `secret` header, over any value the client sent.
- The body is limited to 256 KiB on `/mcp` and 64 KiB on `/oauth/*`; above, the
  client gets a 413 and the API sees no request.

## What the client receives

- The status, the streamed body (an SSE stream arrives event by event),
  `WWW-Authenticate` and `Retry-After`, so a 401 still sends the client to the
  protected-resource metadata and a 429 still tells it how long to wait.
- `Location` as the API wrote it: it is not rewritten. Give the API your app's
  origin as its public one so its redirects and its metadata are absolute URLs
  on the app.
- No `Set-Cookie`.
- `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and
  `X-Content-Type-Options: nosniff`. They apply to these answers only; your
  pages keep the CSP you set for them.

## Errors

| status | when |
| --- | --- |
| 413 | the request body is over the path's limit |
| 502 | the API cannot be reached |
| 504 | the API sent no response headers within `timeout` |

Any other status is the API's own, passed through.
