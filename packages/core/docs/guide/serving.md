# Serving

This page covers running an app: `listen` and its options, `fetch` and
`request` for tests and other servers, `websocket` for a `Bun.serve` of
your own, reading the client's address, and stopping cleanly. Probes and
the graceful shutdown on `SIGTERM` have a page of their own:
[Health and shutdown](health-and-shutdown.md).

```ts
import { alxia } from '@softistx/alxia';

const app = alxia().get('/', ({ reply }) => reply(200, 'hello'));

const server = app.listen({ port: 3000 });
console.log(`listening on ${server.url}`);
// SIGTERM, SIGINT: the requests in flight finish, the onStop hooks run, the process exits
```

## `listen(options?)`

```ts
listen(options?: ListenOptions | number): Bun.Server<unknown>
```

`Bun.serve` with the app. A number is the port. Each declared path goes to
Bun's own router; a request none of them matches goes to `fetch`, which
answers 404 or 405. Sockets and [HTML pages](static-files.md#bun-html-bundles)
are wired in too: pages only work through `listen`, sockets through it or
a `Bun.serve` given [`websocket`](#websocket).

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `port` | `number \| string` | Bun's | the port; `0` picks a free one |
| `hostname` | `string` | Bun's | the interface to listen on |
| `development` | `boolean` | Bun's | Bun's development mode, which hot-reloads `page` bundles |
| `idleTimeout` | `number` | Bun's | seconds before an idle connection is closed (Bun's default is 10; a stream that stays quiet longer, such as an SSE subscription, needs more: [GraphQL subscriptions](../../../graphql/docs/guide/plugins.md#keep-an-idle-subscription-open)) |
| `maxRequestBodySize` | `number` | Bun's | the largest body the server accepts, in bytes; a route's [`bodyLimit`](routes.md#body-size-bodylimit) caps its own below it |
| `tls` | `Bun.TLSOptions` | none | serve HTTPS |
| `shutdownTimeout` | `number` | `10000` | how long the requests in flight have to finish once shutdown starts, in milliseconds ([Health and shutdown](health-and-shutdown.md#graceful-shutdown)) |
| `stopTimeout` | `number` | `5000` | how long the `onStop` hooks have, all of them, in milliseconds; past it the hook still running is named, the hooks after it are skipped, and the shutdown fails ([Health and shutdown](health-and-shutdown.md#graceful-shutdown)) |
| `signals` | `NodeJS.Signals[] \| false` | `['SIGINT', 'SIGTERM']` | the signals that shut the app down gracefully, then exit the process — unless `exit` is `false` or the process has another listener of the signal; `false` installs no handler |
| `exit` | `boolean` | `true` | whether alxia exits the process once a signal shut the app down; `false` leaves the exit to the host |
| `onListen` | `(info: ListenInfo) => void` | none | told the URL, the routes and the route table once the server listens, in every mode, in place of the table printed in dev |

```ts
app.listen({
	port: 443,
	tls: { cert: Bun.file('./cert.pem'), key: Bun.file('./key.pem') },
	maxRequestBodySize: 10 * 1024 * 1024,
});
```

It returns Bun's `Server`, also readable as `app.server` until `stop`.
Its signal handlers are in place before it returns; every `onStart` hook
then runs with the server ([Hooks](hooks.md#onstart-and-onstop)).

## `fetch` and `request`

```ts
readonly fetch: (request: Request, server?: Bun.Server<unknown>) => Promise<Response>;
request(path: string, init?: RequestInit): Promise<Response>;
```

`app.fetch` is the whole app as a fetch handler — every middleware, routing,
validation — and is bound, so it can be passed around:

```ts
export default { fetch: app.fetch }; // `bun run` serves a default export with a fetch
```

`app.request(path, init?)` builds the request against
`http://localhost` and calls `fetch`: the shortest way to test a route.

```ts
import { expect, test } from 'bun:test';

test('POST /users', async () => {
	const response = await app.request('/users', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ name: 'Grace' }),
	});
	expect(response.status).toBe(201);
});
```

Through `fetch` alone there is no server: [`ctx.server`](#the-server-ctxserver)
is `undefined`, the default `ip` is `undefined`, a socket route answers 426,
and a `page` answers 404. Use `listen({ port: 0 })` to test those.

## `websocket`

```ts
get websocket(): Bun.WebSocketHandler<…>
```

The handler `Bun.serve` opens the app's sockets with: what `listen`
passes beside `fetch`. Give both to a server you start yourself, and its
`ws` routes connect as through `listen`:

```ts
const server = Bun.serve({ port: 3000, fetch: app.fetch, websocket: app.websocket });
```

Such a server is not the app's: `app.server` stays `undefined`, and
`onStart` and `onStop` do not run. One handler serves every socket the app
opens, its groups' and plugins' included.

## The server: `ctx.server`

```ts no-check
readonly server: Bun.Server<unknown> | undefined;
```

Every middleware and handler reads the `Bun.Server` serving its request as
`ctx.server`, a plain property of the context:

| How the request came | `ctx.server` |
| --- | --- |
| through `listen` | the server `listen` started, `app.server` |
| through `Bun.serve({ fetch: app.fetch, websocket: app.websocket })` | the server Bun passes `fetch`: `app.fetch(request, server)` |
| through `app.request(…)`, or `app.fetch(request)` alone | `undefined`: no server took the request |

It is `undefined` without a server because there is none to give: a test
calling the app in process, or a runtime calling `fetch` with the request
alone. Guard it with `?.`, or listen in the test
([Troubleshooting](../troubleshooting.md#ctxserver-is-undefined-in-a-test)).
What it is good for:

```ts
import { alxia } from '@softistx/alxia';

const app = alxia()
	.ws('/news', { open: (socket) => socket.subscribe('news'), message: () => {} })
	.post('/news', async ({ server, request, reply }) => {
		// Every socket subscribed to 'news', from a route that is not a socket.
		server?.publish('news', JSON.stringify({ said: await request.text() }));
		return reply(202);
	})
	.get('/export', ({ timeout, reply }) => {
		// A long request: 120 seconds of idle time rather than Bun's default.
		timeout(120);
		return reply(200, 'a long export');
	});
```

- **`server.publish(topic, data)`** reaches every socket that subscribed
  to `topic` ([WebSockets](websockets.md)), from a route, an action, a job.
  It is Bun's own: it sends the bytes as given, which a socket route's
  `send` schema does not check, unlike `socket.publish`.
- **`ctx.timeout(seconds)`** gives the request being served more idle time
  than the server's `idleTimeout`, or `0` for none. Prefer it to Bun's
  `server.timeout(request, seconds)`: Bun honours that call only on the
  `Request` it handed to the server, and under a `bodyLimit` (and so on
  `/graphql`) `ctx.request` is a copy, where the call silently does
  nothing. `ctx.timeout` is bound to the original request, and does nothing
  when no server took the request (`app.request`). A GraphQL resolver reads
  it on its context ([the typed context](../../../graphql/docs/guide/context.md#extending-an-operations-idle-time)).
- **`server.requestIP(request)`** is the connection's address. Read
  `ctx.ip` instead: it is the same address, one text per address, and
  behind a `proxy` the client's rather than the proxy's
  ([below](#the-clients-address-ip)).

## The client's address: `ip`

`ctx.ip` is the address of the connection by default. Behind a proxy that
is the proxy. `forwardedIp` reads the client from the header the proxies
append to:

```ts
import { alxia, forwardedIp } from '@softistx/alxia';

const app = alxia({ ip: forwardedIp({ trusted: 1 }) }) // one proxy in front
	.get('/ip', ({ ip, reply }) => reply(200, ip ?? 'unknown'));
```

> **Security.** Never read the first entry of `X-Forwarded-For`
> (`header.split(',')[0]`). The client writes that entry, and each proxy
> appends the address it saw to the right, so a client that sends
> `X-Forwarded-For: 1.2.3.4` is believed to be `1.2.3.4`: a rate limit keyed
> by `ip` is bypassed by changing the header, and an allow list by naming an
> allowed address. Read from the right, past the proxies you run, as
> `forwardedIp` does. And trust the header only when every request reaches
> the app through your proxy: a client that reaches the app directly sends
> any header it likes. Ranges are the defence, since they believe the header
> from a proxy's address alone; a count of hops cannot tell.

### `forwardedIp({ header, trusted, secret })`

```ts
function forwardedIp(options: ForwardedIpOptions): (request: Request, server: Bun.Server<unknown> | undefined) => string | undefined;
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `trusted` | `number \| string \| string[] \| (address: string) => boolean` | required | the proxies in front of the app (below) |
| `header` | `string` | `'x-forwarded-for'` | the header they append to; `'forwarded'` reads RFC 7239's `for=` |
| `canonical` | `boolean` | `true` | the address in its one text ([below](#one-text-per-address)); `false`, as written |
| `secret` | `{ header: string; value: string \| string[]; appliesTo?: (url: URL) => boolean }` | none | a header only the proxy sets: the forwarded address is believed only when it holds `value` (16 characters or more, a list during a rotation), required and checked when `forwardedIp` is declared; `appliesTo` limits the check to the URLs it accepts (all by default) |

`trusted` names the proxies one of two ways:

- **A number of hops**, `n`: the client is the `n`th entry from the right.
  `trusted: 1` is the last entry, which the one proxy appended;
  `trusted: 2`, the one before it, behind two proxies (a CDN, then a load
  balancer). Whatever stands to its left is never read.
- **CIDR ranges** (`'10.0.0.0/8'`, `'fd00::/8'`, one address `'192.168.1.1'`)
  or a function of the address: the header is believed only when the
  connection comes from such a proxy, and the client is the first entry
  from the right that is not one. A connection from anywhere else is the
  client, whatever it sends. With no server (`app.request`), the
  connection is unknown, and so is the `ip`.

```ts
alxia({ ip: forwardedIp({ trusted: ['10.0.0.0/8', 'fd00::/8'] }) });
alxia({ ip: forwardedIp({ header: 'forwarded', trusted: 1 }) }); // for="[2001:db8::17]:4711"
```

A route reachable both through a proxy and from a server-side BFF can ask
the BFF to prove itself. With `secret`, the forwarded address is honoured
only from a trusted connection whose `secret.header` holds `secret.value`
(compared as SHA-256 digests with `timingSafeEqual`, so neither the value
nor its length leaks); a wrong or missing header answers the connection's
address. The `secret` is checked when `forwardedIp` is declared, as
`trustProxy`'s is: an empty or unset `value` (a variable the platform did
not set), a short one or one with a space at an end throws
`forwardedIp: secret.value …`, so the check is never off by accident. Declare
the variable with `@softistx/alxia-env`, `secret: true`. To go without a secret, say
so at the call site:

```ts
alxia({
	ip: forwardedIp({
		trusted: ['10.0.0.0/8'],
		secret: { header: 'x-proxy-secret', value: env.PROXY_SECRET },
	}),
});

// Without a secret, e.g. in development: leave the option out.
forwardedIp({
	trusted: ['10.0.0.0/8'],
	...(env.PROXY_SECRET
		? { secret: { header: 'x-proxy-secret', value: env.PROXY_SECRET } }
		: {}),
});
```

`@softistx/alxia-proxy` never forwards the secret header upstream: the secret proves
the proxy to this app, not to the next one. Pass `forwardedIp(...)` directly
as the `ip` option: a wrapper (`ip: (r, s) => forwardedIp(o)(r, s)`) loses
the mark that names the header, and `@softistx/alxia-proxy` would then forward the
secret.

To demand the secret on some routes only, give `appliesTo` a test of the
URL (decided on `new URL(request.url)`, whose path Bun normalises before
routing but does not percent-decode or case-fold). Where it answers `false`
the secret is not asked for and plain `trusted` behaviour holds, for the
routes reached straight through the reverse proxy. **Fail closed**: demand
the secret everywhere except a list of public paths, rather than listing
the private ones, since a path written another way (`/%69nternal/`,
`/Internal/`) is not the one a prefix test names:

```ts
forwardedIp({
	trusted: ['10.0.0.0/8'],
	secret: {
		header: 'x-proxy-secret',
		value: env.PROXY_SECRET,
		appliesTo: (url) => !PUBLIC_PATHS.has(url.pathname), // fail closed
	},
});
```

The header must not be `host`, `forwarded`, an `x-forwarded-*` header nor
the `header` option. [`trustProxy`](#trustproxy-trusted-secret-header-untrusted-allow-refusal-canonical-) takes the same `secret`
and also accepts a list of values for a rotation.

The connection's address is the answer when the header is missing, when a
hop count is larger than the entries, and when the entry chosen is
malformed (`unknown`, `_hidden`, a name, an empty entry, a bad IPv6): it is
never skipped to reach the entries to its left, which the client writes.
IPv4 and IPv6 are read, with brackets and a port, which the result drops;
an IPv4-mapped IPv6 address (`::ffff:10.0.0.1`) matches an IPv4 range.

### One text per address

The same address can be written many ways — `2001:DB8:0:0:0:0:0:1`,
`2001:db8::1`, `[2001:db8::1]:443`; `::ffff:192.0.2.1` on a dual-stack
socket and `192.0.2.1` in a header — and a rate-limit key, a log line or
an allow list compared as a string would count one client as several.
So every address core reads for `ctx.ip` — the connection's by default,
`forwardedIp`'s and `trustProxy`'s from the header or the socket — is
given in one canonical text:

| Written | `ctx.ip` |
| --- | --- |
| `2001:0DB8:0000:0000:0000:0000:0000:0001` | `2001:db8::1` |
| `2001:db8:0:0:1:0:0:1` | `2001:db8::1:0:0:1` (the first of equal zero runs) |
| `[2001:db8::1]:443`, `203.0.113.9:8080` | `2001:db8::1`, `203.0.113.9` |
| `::ffff:192.0.2.1`, `::FFFF:c000:201` | `192.0.2.1` |
| `fe80:0:0:0:0:0:0:1%en0` (a socket's) | `fe80::1%en0` |

IPv6 is written as RFC 5952 says: lowercase, no leading zeros, the
longest run of two or more zero groups as `::`. An IPv4-mapped address is
the IPv4 address it maps. A zone id, which only a link-local socket
address carries, is kept as written after the canonical address; in a
header, an entry with one names no client, as before. A `trusted` function
is given the same text. It is the same address, only its text changes, so
it is on by default; `canonical: false` keeps the address as written, and
a custom `ip` function is read as it returns. `canonicalIp(address)` gives
your own values the same form:

```ts
import { alxia, canonicalIp } from '@softistx/alxia';

const blocked = new Set(['2001:DB8::0:1', '::ffff:198.51.100.4'].map(canonicalIp));
const app = alxia()
	.use((ctx, next) => (blocked.has(ctx.ip ?? '') ? ctx.reply(403, 'blocked') : next()))
	.get('/', ({ reply }) => reply(200, 'ok'));
```

To read anything else, `ip` is any function
`(request: Request, server: Bun.Server<unknown> | undefined) => string | undefined`,
and `ctx.ip` is what it returns, in every middleware and handler. A header a
platform sets, such as `CF-Connecting-IP`, is one such function, safe only
when the app is reachable through that platform alone.

When the app also needs the scheme and host the client asked for, declare
the proxies once with the `proxy` option instead: it reads `ctx.ip` the
same way, and those two besides.

### The client as words: `describeDevice(ua)`, its kind, and `@softistx/alxia/device`

A list of sessions or devices shows a person "Chrome on macOS", not a
User-Agent. `describeDevice(ua)` reads one, with the order that matters (Edge,
Opera, Firefox and Chrome on iOS also carry `Chrome` or `Safari`).

```ts
import { describeDevice } from '@softistx/alxia';

describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'); // 'Safari on macOS'
describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) CriOS/120.0 Mobile Safari/604.1'); // 'Chrome on iOS'
describeDevice(null); // null
```

- Browsers, tried in this order: Edge, Opera, Firefox (also `FxiOS`), Chrome
  (also `CriOS`), Safari.
- Systems: Windows, iOS (iPhone, iPad, iPod), Android, macOS, ChromeOS, Linux.
- When only one of the two is known, that one alone (`'Firefox'`,
  `'Windows'`). An empty, blank or `null` agent gives `null`; an agent that
  names neither gives its first 40 characters.

- The names are product names and stay as written; the only word added is
  "on" (`separator` changes it), so wrap the result in your own catalogue
  string where the screen is translated.
- It is a label for people, not detection: do not branch on it.

#### Another language, a kind, a fallback

```ts
import { describeDevice, deviceKind, parseDevice } from '@softistx/alxia/device';

const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';

describeDevice(ua, { separator: ' sur ' }); // 'Safari sur iOS'
deviceKind(ua); // 'phone'  ('tablet' | 'computer'; null when the agent names no system)
parseDevice(ua); // { browser: 'Safari', system: 'iOS', kind: 'phone' }
describeDevice('curl/8.4.0', { fallback: 'Unknown device' }); // 'Unknown device'
```

- `separator` replaces the English ` on `; the browser and system names stay
  product names. `fallback` replaces the first 40 characters of an agent that
  names neither; a blank or `null` agent still gives `null`.
- `@softistx/alxia/device` exports the same functions and imports no Node module,
  so a browser bundle (a settings screen listing sessions) can take them
  without the framework.

## Behind a proxy: `proxy`

A proxy that terminates TLS talks to the app over plain HTTP, on an address
of its own: `ctx.url` is `http://10.0.0.5:3000/…`, not the
`https://example.com/…` the client asked for. `trustProxy` declares the
proxies in front of the app once, and every value they forward is read
through that one definition — the client's address, `ctx.ip`, and the
scheme and host it asked for, `originalUrl(ctx)`:

```ts
import { alxia, originalUrl, trustProxy } from '@softistx/alxia';

const app = alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) }).get(
	'/login',
	(ctx) => {
		// https://example.com/callback, behind the proxy; the request's own URL without it
		const callback = new URL('/callback', originalUrl(ctx)).href;
		return ctx.reply(200, { ip: ctx.ip ?? null, callback });
	},
);
```

`ctx.ip` is what `forwardedIp` with the same `trusted` and `header` reads,
so `alxia({ ip: forwardedIp(o) })` and `alxia({ proxy: trustProxy(o) })`
give the same address: keep `forwardedIp` when the address is all the app
reads. Give `ip` or `proxy`, not both: the app throws when it is built.

### `trustProxy({ trusted, secret, header, untrusted, allow, refusal, canonical })`

```ts
function trustProxy(options: StrictProxyOptions): ProxyTrust; // untrusted: 'refuse-all', trusted by address, allow
function trustProxy(options: SecretStrictProxyOptions): ProxyTrust; // untrusted: 'refuse-all', any trusted, a secret, allow
function trustProxy(options: TrustProxyOptions): ProxyTrust;
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `trusted` | `number \| string \| string[] \| (address: string) => boolean` | required | the proxies in front of the app, as for [`forwardedIp`](#forwardedip-header-trusted-secret-) |
| `secret` | `{ header: string; value: string \| string[] }` | none | a header only the proxies set: the proxy is believed only when `trusted` AND the secret hold ([below](#trusting-a-proxy-by-secret)) |
| `header` | `string` | `'x-forwarded-for'` | `'x-forwarded-for'`: the address from it, the scheme from `X-Forwarded-Proto`, the host from `X-Forwarded-Host`, its port from `X-Forwarded-Port` ([below](#the-port)); `'forwarded'`: all three from RFC 7239's `for=`, `proto=` and `host=`; another name: the address from that header, the rest from `X-Forwarded-*` |
| `untrusted` | `'ignore' \| 'refuse' \| 'refuse-all'` | `'ignore'` | what a request from a connection that is no proxy gets: its forwarding headers ignored, refused when it carries one, or refused whatever it carries ([below](#refusing-an-untrusted-peer)) |
| `refusal` | `(refused: RefusedRequest) => Response \| Promise<Response>` | the default 403 | the app's own answer to a refused request, which must be a 403 ([below](#answering-the-refusal-yourself)) |
| `allow` | `string \| string[] \| (request: Request, peer: string \| undefined) => boolean` | none | under `'refuse-all'` alone: what passes from another connection ([below](#only-the-proxies-refuse-all)) |
| `canonical` | `boolean` | `true` | `ctx.ip` in its [one text](#one-text-per-address); `false`, as written |

`originalUrl(ctx)` is a copy of `ctx.url` with the scheme, host and port the
proxies said: change it freely, the request's URL stays. `ctx.url` itself
is never rewritten, so routing, `ctx.url.pathname` and every package
reading it see the request as it reached the app.
`@softistx/alxia-telemetry`'s `url.scheme`, `server.address` and `server.port`, and the
`X-Forwarded-Proto` and `-Host` that `@softistx/alxia-proxy` sends upstream, read it:
the public scheme, host and port behind a trusted proxy.

**What is believed.** The scheme and host are read only from a connection
`trusted` names — under ranges or a function, a peer they hold; under a
hop count, every connection, which is why a count is safe only when the
app is reachable through the proxies alone. From any other connection,
both are the request's own, whatever it sends: a client that reaches the
app directly with `X-Forwarded-Proto: https` and `X-Forwarded-Host:
bank.example` gets its own `http://` URL. Among the entries, the one read
is the one the outermost of your proxies wrote, as for the address: with
`X-Forwarded-For`, the entry as many places from the right as there are
proxies (the hop count, or those the ranges found), the leftmost when a
proxy set the header rather than appending to it; with `Forwarded`, the
`proto=` and `host=` of the element whose `for=` is the client. What the
client wrote to the left is never read. Under a hop count, a request whose
address entry is missing or malformed — fewer entries than hops, the sign
it did not come through every proxy — has neither read, as its `ctx.ip` is
the connection's. A `Forwarded` element whose `for=` is an obfuscated
identifier (`_hidden`, `unknown`) counts as no address there: name the
proxies by range to read its `proto=` and `host=`.

**What is valid.** (The port has [its own rules](#the-port).) The scheme is `http` or `https`, in any case; the host
is a bare `host[:port]` — a name, an IPv4 address, or an IPv6 address in
brackets, and a port from 1 to 65535. Anything else — `ftp`, a path
(`example.com/x`), userinfo (`user@example.com`), a query, a space, a name
the URL parser would rewrite (`0x7f.1`) — says nothing, and that part of
the request's URL stands. A `Forwarded` value may be quoted
(`host="example.com:8443"`); a parameter given twice in one element says
nothing.

#### The port

A port is read from the host or from `X-Forwarded-Port`, the one the same
hop wrote as the scheme and the host, by the same rule: the entry the
outermost of your proxies wrote, from a trusted connection alone. A port the
host carries (`X-Forwarded-Host: api.example.com:8443`) wins: it was written
with the host it belongs to, while nginx's `$server_port` and an ALB's
`X-Forwarded-Port` name the port the proxy listened on and say nothing of
a host that names its own. The header names the port only of a host that
names none, and only beside a forwarded host: the proxy's port next to the
app's own internal host would name an address nobody asked for.

```ts
// X-Forwarded-Proto: https, X-Forwarded-Host: api.example.com, X-Forwarded-Port: 8443
originalUrl(ctx).href; // https://api.example.com:8443/…
// X-Forwarded-Port: 443 with https: the default is left out, https://api.example.com/…
```

The value is digits alone, 1 to 65535, with no sign and no leading zero;
anything else is ignored, as any malformed entry is, and the host's own
stands. The scheme's default port (443 for `https`, 80 for `http`) is left
out. `Forwarded` (RFC 7239) has no port parameter, so with `header:
'forwarded'` the port is the one in `host=`, and `X-Forwarded-Port` is not
read. Under `untrusted: 'refuse'`, a request from an untrusted connection
carrying `X-Forwarded-Port` is refused like one carrying the other headers.

> **Security.** Your outermost proxy must **overwrite**
> `X-Forwarded-Proto`, `X-Forwarded-Host` and `X-Forwarded-Port` (or `Forwarded`) with what it
> saw, and the proxies behind it pass them on. Appending is safe only when
> **every** proxy in the chain appends: an outer proxy that appends while
> an inner one passes the list on hands the app the client's own value
> (`evil.example, example.com` reads `evil.example`), and one that passes
> the client's header on unchanged does the same. No reading of the list
> can tell those apart, and `untrusted: 'refuse'` does not help: the
> connection is your proxy's. nginx passes the client's header on unless
> told otherwise: write `proxy_set_header X-Forwarded-Proto $scheme;` and
> `proxy_set_header X-Forwarded-Host $host;` (`$http_host` when the host has
> a port of its own) at the edge, and `proxy_set_header X-Forwarded-Port
> $server_port;` if you send the port. A load balancer
> such as AWS's overwrites them. Prefer ranges to a hop count, so a
> connection that bypasses the proxies is never believed.

### Refusing an untrusted peer

With `untrusted: 'refuse'`, a request that carries `Forwarded`,
`X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`,
`X-Forwarded-Port` or the `header` given, from a connection the ranges or the function do not name, is
answered 403 — `{ "error": "untrusted_proxy" }`, or a problem under
`errors: 'problem'` — before routing and before any middleware, so nothing
the app runs reads what such a request claims, and a logger does not see
it. A request with none of those headers passes: a load balancer's or an
orchestrator's health probe, which sends none, reaches `/health` and
`/ready` from any address; to refuse those too, see
[`refuse-all`](#only-the-proxies-refuse-all). Refusing needs the proxies
named by address or a [secret](#trusting-a-proxy-by-secret); with a bare hop
count, which cannot tell a proxy, `trustProxy` throws.

```ts
alxia({ proxy: trustProxy({ trusted: ['10.0.0.0/8'], untrusted: 'refuse' }) });
```

### Answering the refusal yourself

The default body is `{ "error": "untrusted_proxy" }`, or a problem under
`errors: 'problem'`. `refusal` replaces it, under `'refuse'` and
`'refuse-all'` alike. It is given `{ request, url, ip, refusal }` — the
request, its URL, the connection's own address (never one a forwarding
header wrote) and why it is refused, `'headers'` or `'peer'` — and answers
a `Response`, which may be async and must have status 403: a refusal stays
one, so any other status, or a throw, is the app's 500.

```ts
alxia({
	proxy: trustProxy({
		trusted: ['10.0.0.0/8'],
		untrusted: 'refuse-all',
		refusal: () => new Response('forbidden', { status: 403 }),
	}),
});
```

The refusal comes before routing, so no hook of the app sees it:
no middleware, `derive`, `decorate`, `settle` or `onError` handler runs,
and `refusalOf` has nothing to read. `refusal` is the one place that
answers it, and it runs with no context but those four values. Read
nothing of `request` into the body unless you mean to: its headers come
from a connection that is no proxy.

### Only the proxies: `refuse-all`

`'refuse'` lets a request with no forwarding header through from anywhere,
so that probes pass. An app that only its proxies may reach refuses every
other connection, headers or not, with `untrusted: 'refuse-all'`: the same
403, in the app's error format (a problem's `detail` reads `A connection
that is no trusted proxy`), before routing and every middleware. A
connection of unknown address — `app.request`, with no server — is
refused too. As with `'refuse'`, a bare hop count cannot tell a proxy: with
`trusted` a number and no `secret`, it is a compile error, and `trustProxy`
throws.

`allow` is the escape, checked only for a connection `trusted` does not
name: peers by CIDR range or address, or a test of the request and the
peer's address as `ctx.ip` shows it (`undefined` with no server), which
lets the request through when it returns `true` — anything else, a
throw included, refuses it. What it lets through is a direct client: its forwarding headers are not read, and its `ctx.ip` is
the connection's.

```ts
alxia({
	proxy: trustProxy({
		trusted: ['10.0.0.0/8'],
		untrusted: 'refuse-all',
		allow: ['127.0.0.1', '::1'], // a sidecar or a local probe
	}),
});

alxia({
	proxy: trustProxy({
		trusted: ['10.0.0.0/8'],
		untrusted: 'refuse-all',
		// the probes, from whatever node the orchestrator runs them on
		allow: (request) => ['/health', '/ready'].includes(new URL(request.url).pathname),
	}),
});
```

**Keeping the probes working.** A load balancer's own health check comes
from its addresses, which `trusted` already names: it passes. An
orchestrator's probe — Kubernetes' kubelet, a container platform's agent —
comes from the node, which is no proxy: allow the nodes' range (`allow:
['10.1.0.0/16']`), or the probes' paths, as above. Compare the path
exactly, as above: `pathname.startsWith('/health')` lets `/healthz-admin`
through too, while the exact comparison refuses an encoded or
differently cased spelling the router would still serve, which fails
closed. A path predicate lets anyone reach those paths directly, so keep
what they answer to the probes' needs (`health()`'s `details` off).

**Pages are not gated.** Bun serves a [`page()`](static-files.md) itself,
before anything the app runs, so `'refuse-all'` could not refuse it:
`listen` throws when the app has one. Build the pages and serve them with
`static()`, which runs behind the refusal, or keep `untrusted: 'refuse'`.

`trustProxy`'s two forms are overloads: an `untrusted` typed as a union of
modes (`'refuse' | 'refuse-all'`) matches neither, so pick the form where
the options are written, or cast the options to the one you mean.

With no server (`app.request`, `app.fetch` alone), the connection is
unknown and never a proxy: a spec that sends forwarding headers gives
`fetch` a server whose `requestIP` names one, or is refused.

### Trusting a proxy by secret

Addresses name a proxy only when the network lets nothing else claim them.
On a platform where the proxy's address is not stable, or where a hop count
is all you can say, have the proxy prove itself: it sets a header to a
secret only it and the app know.

```ts
import { alxia, trustProxy } from '@softistx/alxia';
import { env } from './env';

const app = alxia({
	proxy: trustProxy({
		trusted: 1,
		secret: { header: 'x-app-proxy-secret', value: env.PROXY_SECRET },
		untrusted: 'refuse',
	}),
});
```

A request is believed — its address, scheme, host and port read exactly as
for an address-trusted proxy — only when the connection is a trusted proxy
(ranges or a function, when given) AND the header holds the secret. A
request with a wrong or missing secret is untrusted, and `untrusted` decides
what that means: `'ignore'` reads nothing and refuses nothing; `'refuse'`
answers 403 (reason `'headers'`) a request that carries a forwarding header
or the secret header, so a wrong secret is refused and a probe with none
passes; `'refuse-all'` answers 403 (reason `'peer'`) every one `allow` does
not let through. A hop count can refuse only with a `secret`: the secret is
what tells the proxy. Each proxy in front of the app that appends to `X-Forwarded-For` adds one hop: with a platform's load balancer between the BFF and the app, say, count `trusted: 2`.

The proxy, say a BFF, sets the header on every request it sends, and a
**fresh** `X-Forwarded-For` of its own, never the client's copy passed through:

```ts
import { proxy } from '@softistx/alxia-proxy';

app.use(
	proxy('http://app.internal:3000', {
		headers: {
			request: {
				'x-app-proxy-secret': () => env.PROXY_SECRET,
				'x-forwarded-for': (ctx) => ctx.ip,
			},
		},
	}),
);
```

**Rotating.** Give the app both values, the new one first, then switch the
proxy, then drop the old one: deploy `value: [env.PROXY_SECRET, env.PROXY_SECRET_OLD]`,
switch the BFF to the new value, and remove the old value once nothing sends
it. Every accepted value is compared on every request, none skipped.

**Checked once.** `trustProxy` throws when it is declared, never on a
request, and never quotes a value: the header must be a valid header name
and not `host`, `forwarded`, any `x-forwarded-*` nor the `header` option;
each value a string of 16 characters or more.

**The header does not travel on.** The name is kept on the request's
context, `proxySecretHeader(ctx)`, and `@softistx/alxia-proxy` deletes it before it
forwards a request, so an upstream never receives it. `@softistx/alxia-logger` and
`@softistx/alxia-telemetry` write no header, so the value reaches no log line nor span.

**Security.** The secret is a bearer credential: whoever holds it is
believed, whatever address it comes from.

- Use TLS between the proxy and the app, or anyone on the path reads it.
- Use 32 random characters or more, from a generator, never a word.
- Never pass the client's copy through: the proxy sets the header itself.
- `ctx.headers` and the request a `refusal` function is given still hold the
  header. Do not log or echo them.
- Keep it in a secret store and in `@softistx/alxia-env` with `secret: true`, which
  prints it as `***`.

### Paths only the relay reaches

Some paths an API serves only to its own backend-for-frontend: an MCP
server and its OAuth endpoints, relayed to the browser's origin by the UI
host. `requireProxySecret` refuses a request to them that does not carry the
relay's shared secret, so a client that finds the API's address cannot skip
the relay.

```ts
import { alxia, forwardedIp, MCP_RELAY_PATHS, requireProxySecret } from '@softistx/alxia';
import { env } from './env';

const secret = { header: 'x-app-proxy-secret', value: env.PROXY_SECRET };

const app = alxia({ ip: forwardedIp({ trusted: 1, secret }) })
	.use(requireProxySecret({ paths: MCP_RELAY_PATHS, secret }))
	.get('/mcp', (ctx) => ctx.reply(200, { ok: true }));
```

A request to a guarded path without the header, or with another value,
answers 403, the same answer for both:

```json
{ "error": "proxy_secret_required" }
```

Under `errors: 'problem'` it is a problem with status 403 and the detail
`This path is reached through the application only`. Every other path goes
on.

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `paths` | `` readonly `/${string}`[] `` | required | The guarded paths, such as `MCP_RELAY_PATHS`. A literal path: no `:`, `*`, `?`, `#` or `%`, no trailing `/` |
| `secret` | `{ header, value }` | required | The header the relay sets and its value, 16 characters or more; `value` may be a list for a [rotation](#trusting-a-proxy-by-secret) |

- **A path covers what is under it**, segment by segment: `/mcp` covers
  `/mcp/` and `/mcp/x`, not `/mcpx`. The path is read as the router reads it:
  decoded, empty segments collapsed, without case.
- **Give it to `use()` before the routes it guards.** It is an ordinary
  middleware: it runs on every request no route matches, so an unrouted
  guarded path is refused 403 before it is a 404 and never tells an outsider
  whether it exists, and on the routes declared after it. A route declared
  before it, or mounted by a plugin before it, is not guarded.
- **Under `errors: 'problem'`** the 403 is a problem whose `code` is
  `proxy_secret_required`.
- **The secret is checked once, when the middleware is made.** An unset
  variable throws instead of turning the check off. The messages are those
  of [`trustProxy({ secret })`](#trusting-a-proxy-by-secret), under the
  `requireProxySecret:` prefix. The value is compared as SHA-256 digests with
  `timingSafeEqual`, and every accepted value is compared.
- **Without a secret (development), leave the middleware out** rather than
  passing an empty value:

```ts
const app = alxia().use(
	...(env.PROXY_SECRET
		? [requireProxySecret({ paths: MCP_RELAY_PATHS, secret: { header: 'x-app-proxy-secret', value: env.PROXY_SECRET } })]
		: []),
);
```

Use the same header and value as `forwardedIp`'s `secret` (as above): one
secret then proves the relay for both its forwarded address and its paths.
The UI host's relay sets the header on every request it sends
(`mcpRelay`'s `secret`, see the
[MCP guide](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/mcp.md)).

`MCP_RELAY_PATHS` is `/mcp`, `/oauth/authorize`, `/oauth/token`,
`/oauth/register`, `/oauth/revoke`, `/.well-known/oauth-authorization-server`
and `/.well-known/oauth-protected-resource/mcp`. `OAUTH_LIMITED_PATHS` is the
four `/oauth/*` endpoints among them: the ones a reverse proxy in front of
the UI host rate-limits, since two take anonymous callers. `/oauth/consent`
is the UI's own page and is in neither.

```ts
import { MCP_RELAY_PATHS, OAUTH_LIMITED_PATHS } from '@softistx/alxia';
import type { McpRelayPath, OAuthLimitedPath } from '@softistx/alxia';

const limited: readonly OAuthLimitedPath[] = OAUTH_LIMITED_PATHS;
const relayed: readonly McpRelayPath[] = MCP_RELAY_PATHS;
```

### Behind Cloudflare and a reverse proxy

This is for proxied DNS records pointing at an open origin. Behind a
Cloudflare Tunnel, see [Behind a Cloudflare Tunnel](#behind-a-cloudflare-tunnel).

With Cloudflare (proxied) in front of a reverse proxy such as Traefik, a
request travels `client → Cloudflare edge → Traefik → app`. The app's
connection is Traefik's. Traefik, told to trust Cloudflare's ranges
(`forwardedHeaders.trustedIPs`), keeps what Cloudflare sent and appends the
address it saw, so the app receives
`X-Forwarded-For: <client>, <cloudflare edge>`. List **every hop's range**
in `trusted`: the client is the first entry from the right that is in none
of them. With only Traefik's range listed, that entry is the Cloudflare
edge, so every client has a Cloudflare address, a per-address rate limit
shares a few buckets and an audit log records Cloudflare's addresses.

`cloudflareRanges` is Cloudflare's published list (IPv4 and IPv6), a frozen
array, and `cloudflareRangesFetched` the day it was copied from
<https://www.cloudflare.com/ips-v4> and <https://www.cloudflare.com/ips-v6>
(a nightly check fails when they change):

```ts
import { alxia, cloudflareRanges, trustProxy } from '@softistx/alxia';

const app = alxia({
	proxy: trustProxy({ trusted: [...cloudflareRanges, '172.16.0.0/12'], untrusted: 'refuse' }), // + Traefik's network
}).get('/ip', (ctx) => ctx.reply(200, { ip: ctx.ip ?? null }));
```

`parseTrustedProxies(raw)` reads the list from an environment variable, such as
`TRUSTED_PROXIES=cloudflare,172.16.0.0/12`: comma-separated, each entry trimmed,
and the keyword `cloudflare` (any case) stands for `cloudflareRanges` at its
place, beside CIDR ranges and addresses (IPv4 and IPv6). An unset or blank
value gives `[]`. It throws an `Error` naming the entry on an empty entry
(`a,,b`), on an entry with a port, on anything that is not an address, a range or the keyword, and on a
range that would trust every address (`0.0.0.0/0`, `::/0`), so a typo stops
the app at start instead of trusting too much or too little. The `create`
templates use it for their `TRUSTED_PROXIES`:

```ts
import { alxia, parseTrustedProxies, trustProxy } from '@softistx/alxia';

const trusted = parseTrustedProxies(Bun.env.TRUSTED_PROXIES);
const app = alxia({
	...(trusted.length > 0 && { proxy: trustProxy({ trusted, untrusted: 'refuse' }) }),
});
```

Traefik must trust the same ranges, or it replaces the header with what it
saw (Cloudflare's address):

```yaml
# traefik static configuration, on the entry point
entryPoints:
  websecure:
    forwardedHeaders:
      trustedIPs: [173.245.48.0/20, 103.21.244.0/22, 103.22.200.0/22] # … all of Cloudflare's ranges
```

**Do not read `CF-Connecting-IP`.** Traefik sanitises `X-Forwarded-*` only:
a request sent straight to the origin carries any `CF-Connecting-IP` its
sender wrote, and the app believes it. The `X-Forwarded-For` chain, read
from the right past ranges you listed, is not forgeable that way.

### Behind a Cloudflare Tunnel

With a Cloudflare Tunnel the origin opens no port: `cloudflared` (a
container on the proxy network) dials out, and a request travels
`client → Cloudflare edge → cloudflared → Traefik → app`. Cloudflare keeps
the `X-Forwarded-For` the visitor sent and appends the real client, and
`cloudflared`'s address is appended after it, so a forged request reaches the
app as `X-Forwarded-For: 1.2.3.4, <real client>, 172.20.0.3`, from Traefik's
connection. The only proxies are `cloudflared` and Traefik, both in the proxy
network: Cloudflare's ranges are never a hop to skip. List that network, and
**leave the `cloudflare` keyword out**. The range is the form to prefer, since
it also checks the peer, which a hop count does not:

```sh
TRUSTED_PROXIES=172.16.0.0/12
```

```ts
import { alxia, trustProxy } from '@softistx/alxia';

const app = alxia({
	proxy: trustProxy({ trusted: ['172.16.0.0/12'], untrusted: 'refuse' }), // the proxy network
}).get('/ip', (ctx) => ctx.reply(200, { ip: ctx.ip ?? null }));
```

A hop count is code only, since `TRUSTED_PROXIES` cannot hold one
(`parseTrustedProxies('2')` throws): `trustProxy({ trusted: 2 })` skips the
two proxies, `cloudflared` and Traefik.

The keyword is harmful here: a visitor whose own egress address is a
Cloudflare one (WARP, the 1.1.1.1 app) would be skipped as a proxy, and the
forged entry to its left taken as the client. `X-Real-Ip` is `cloudflared`'s
address, and `CF-Connecting-IP` is not read (see above). Keep the keyword for
proxied DNS records in front of an open origin, the setup of the section
above.

### What reads the original URL

`@softistx/alxia-react-router` hands React Router a request at `originalUrl(ctx)`,
so `request.url` in a loader or an action is the public one. In the core,
`redirect(location)` sends the location as given, which a browser resolves
against the URL it asked for: a relative one needs nothing; build an
absolute one from `originalUrl(ctx)`, as for a cookie's `secure` on
`ctx.set.cookies` when it depends on the scheme. Nothing else in the
packages reads the scheme: `secureHeaders` sends `Strict-Transport-Security`
on every response, which a browser ignores over plain HTTP; the cookies
`@softistx/alxia-janus` and `@softistx/alxia-language` set are `Secure` by default; `apiDocs`'
`servers` come from the document, and its `connect-src 'self'` is resolved
by the browser against the page's own URL.

## The options of `alxia()`

```ts
function alxia<const Prefix extends '' | RoutePath = ''>(options?: AlxiaOptions<Prefix>): Alxia<…>;
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `prefix` | `` `/${string}` `` | `''` | prepended to every route ([Groups and plugins](groups-and-plugins.md#prefixes)) |
| `validateResponses` | `boolean` | `true` | check and strip replies ([Replies](replies.md#validateresponses)) |
| `ip` | function | the connection's | [above](#the-clients-address-ip) |
| `proxy` | `trustProxy(…)` | none | the proxies in front of the app: `ctx.ip`, in place of `ip`, and `originalUrl(ctx)` ([above](#behind-a-proxy-proxy)) |
| `errors` | `'json' \| 'problem'` | `'json'` | the format of the errors alxia answers itself: `{ error: … }` bodies, or RFC 9457 problems ([Errors](errors.md)) |

## Stopping

```ts
stop(closeActiveConnections?: boolean): Promise<void>
```

Shuts the server `listen` started down, gracefully — what `SIGTERM` and
`SIGINT` run, without the exit: readiness turns 503, new connections are
refused, open sockets close with 1001, the requests in flight finish
within `shutdownTimeout`, then each `onStop` hook is awaited in turn.
`closeActiveConnections` closes the requests in flight at once. Called
again while it runs, or once it ran, `stop()` returns the same promise:
the `onStop` hooks run once per `listen`, each given the stopped server.
Called before `listen`, it runs the `onStop` hooks alone, given `undefined`. One server at a time: `listen()` on an app that
already listens throws `listen(): the app already listens on <url>; stop()
it first` — stop it with `app.stop()`, not the Bun server's own `stop()`,
which the app does not see.

```ts
const app = alxia()
	.onStop(async () => {
		await queue.flush();
	})
	.get('/', ({ reply }) => reply(200));

app.listen(3000); // SIGTERM: the requests in flight, queue.flush(), exit 0
```

In a test, `await app.stop()` after `listen({ port: 0 })` frees the port
and runs the hooks; the order of each step, and a process that keeps its
signals, are in [Health and shutdown](health-and-shutdown.md#graceful-shutdown).

## Introspection

| Getter | Holds |
| --- | --- |
| `app.routes` | every HTTP route as the app runs it (`RouteDefinition`): method, full path, schema, handler — what `@softistx/alxia-openapi`'s `matchesSpec` checks against the document |
| `app.sockets` | every socket route (`SocketDefinition`) |
| `app.server` | the server `listen` started, until `stop` |

```ts
for (const route of app.routes) console.log(route.method, route.path);
```

## See also

- [Getting started](getting-started.md): a first app and its tests.
- [Hooks](hooks.md#onstart-and-onstop): `onStart` and `onStop`.
- [Health and shutdown](health-and-shutdown.md): `health()`, and what a
  `SIGTERM` does.
