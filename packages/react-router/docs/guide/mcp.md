# MCP and OAuth through the BFF

An MCP client (an assistant's connector) talks to one origin: your app's. The
app is a BFF, so it relays the API's MCP server and OAuth endpoints instead of
exposing the API itself. `@softistx/alxia-react-router/mcp` is that relay.

It imports `@softistx/alxia-proxy`, an optional peer of the package that your app
installs (`bun add @softistx/alxia-proxy`), and `@softistx/alxia` (a required peer) for the
list of paths it relays, `MCP_RELAY_PATHS`.

## Relay the endpoints

`mcpRelay` returns a plugin for `beforeAll`, so it runs before the client's
files, your middlewares and the pages:

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';
import { mcpRelay } from '@softistx/alxia-react-router/mcp';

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
| `consent` | the [request binding cookie](#bind-a-consent-request-to-the-browser): `{ path?, origin? }`, on by default; `false` turns it off. A `path` not starting with `/` or an `origin` that is not `http(s)://` throws a `TypeError` |

## The paths

Exactly `MCP_RELAY_PATHS` of `@softistx/alxia`, whatever the method:

- `/mcp`
- `/.well-known/oauth-authorization-server`
- `/.well-known/oauth-protected-resource/mcp`
- `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`

The API and your deploy read the same list, so the three never drift apart
(see the next section).

`/oauth/consent` is a page of your app (see [the consent screen](oauth.md)) and
is **not** relayed. Neither is any other path (`/mcp/`, `/mcp/x`,
`/oauth/other`): they fall through to your routes.

## Let the API accept them from the relay alone

The API serves these paths on its own address too. Make it refuse any request
that did not come through the relay, with the same secret the relay sets:

```ts
// the API
import { alxia, forwardedIp, MCP_RELAY_PATHS, requireProxySecret } from '@softistx/alxia';

// unset in development: the API then serves those paths to anyone, as it does without a relay
const value = process.env.API_PROXY_SECRET;
const secret = value ? { header: 'x-app-proxy-secret', value } : undefined;

const api = alxia({ ip: forwardedIp({ trusted: 1, ...(secret && { secret }) }) });

export const app = secret
	? api.use(requireProxySecret({ paths: MCP_RELAY_PATHS, secret }))
	: api;
```

A request to one of the paths without the header answers 403
`{ "error": "proxy_secret_required" }`. Using the same header and value as
`forwardedIp`'s `secret` means one secret proves the relay for both its
forwarded address and its paths. See
[Serving: paths only the relay reaches](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/serving.md#paths-only-the-relay-reaches).

## Rate-limit the OAuth endpoints

`/oauth/register` and `/oauth/authorize` answer anonymous callers. A reverse
proxy in front of the app can limit them by path with `OAUTH_LIMITED_PATHS`
of `@softistx/alxia`, the four OAuth endpoints (`/oauth/consent` is your page and
is not among them):

```ts
import { OAUTH_LIMITED_PATHS } from '@softistx/alxia';

// one rule per path, in the proxy's own configuration language
for (const path of OAUTH_LIMITED_PATHS) console.log(`limit ${path}`);
```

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
- No `Set-Cookie` of the API's. The one cookie the relay sets itself is the [request binding](#bind-a-consent-request-to-the-browser), on `/oauth/authorize`.
- `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and
  `X-Content-Type-Options: nosniff`. They apply to these answers only; your
  pages keep the CSP you set for them.

## Bind a consent request to the browser

The API's `/oauth/authorize` answers a redirect to your consent page,
`/oauth/consent?request_id=…`. Without more, anyone signed in who learns that
address (a shared link, a log) can read the pending request or approve it for
their own account. So the relay binds the request to the browser that opened
it: when the answer redirects to **your own origin and your consent path**, it
adds an httpOnly, `SameSite=Lax`, `Path=/` cookie naming the request id, for an
hour. The consent route ([the consent screen](oauth.md#bind-the-request-to-the-browser))
reads it back.

```ts
mcpRelay({
	api: 'https://api.internal:3000',
	secret: { header: 'x-app-proxy-secret', value: process.env.API_PROXY_SECRET ?? '' },
	// Behind a proxy that ends TLS, the origin the browser sees:
	consent: { origin: 'https://app.example' },
});
```

- Only a 3xx whose `Location` is on the app's origin and on `consent.path`
  (`/oauth/consent` by default) counts. A redirect to another host never does,
  even to a path that looks like `/oauth/consent` there (an error redirect to
  a client's `redirect_uri`). The id must match `[\w-]{1,200}`.
- `consent.origin` is the app's public origin. By default it is the origin the
  client asked for (`originalUrl`: the scheme and host a `trustProxy` in
  `createServer({ proxy })` reports). Without a trusted proxy in front of a
  TLS-ending one it is `http://`: the cookie is then plain, and an absolute
  `https://` `Location` does not match. Give the public origin there. Its
  protocol decides `Secure` and the name: `__Host-alxia_oauth_request` over
  HTTPS, `alxia_oauth_request` over plain HTTP; `oauthConsent({ origin })` takes the same origin and reads that one name (without it, the name of its own request's scheme), so a cookie planted over HTTP is not read on HTTPS (`CONSENT_COOKIE`,
  `CONSENT_COOKIE_PLAIN`, also exported by `@softistx/alxia-react-router/oauth`).
- A newer authorize replaces the cookie: one pending consent per browser.
- `Lax`, not `Strict`: the authorize link comes from the client's site, and a
  `Strict` cookie would not come back on that navigation. The binding cookie
  does not depend on your session cookie. If *your session* cookie is
  `Strict`, a browser arriving cross-site from a web-based client is asked to
  sign in again on the consent page, whatever the binding does.
- `consent: false` turns it off, for an app that binds some other way.

## Errors

| status | when |
| --- | --- |
| 413 | the request body is over the path's limit |
| 502 | the API cannot be reached |
| 504 | the API sent no response headers within `timeout` |

Any other status is the API's own, passed through.
