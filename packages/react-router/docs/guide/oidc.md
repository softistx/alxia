# A relying party of an external OpenID Connect issuer

> Signing in with Clavix? [`clavixRoutes`](clavix.md) is this client with PAR, DPoP, the
> sign-in, callback and sign-out routes and the refusal pages already set.

A BFF that signs its users in with an issuer it does not own (Keycloak,
Authentik, Google, Microsoft Entra, an in-house provider) is an OpenID
Connect *relying party*. The API's own sessions (`/session`) and a social
sign-in delegated to the API do not cover that: the code flow runs between
the BFF and the issuer. `@softistx/alxia-react-router/oidc` holds the whole flow, so
an app writes no crypto (and [little else](#less-glue)).

| subpath | holds | imports |
| --- | --- | --- |
| `@softistx/alxia-react-router/oidc` | `oidcClient`, `oidcFromEnv`, `signInRoute`, `callbackRoute`, `signOutRoute`, `dpopFetch`, `OidcEnvError`, `OidcError`, `generateDpopKey`, `signDpopProof`, and the types `OidcOptions`, `OidcClient`, `OidcUser`, `OidcErrorCode`, `OidcEnvSource` (what `oidcFromEnv` takes), `OidcEnvOptions` (what it returns), `SignInRouteOptions`, `CallbackRouteOptions`, `SignOutRouteOptions`, `DpopFetchOptions`, `DpopFetch`, `DpopRefresher`, `DpopKey`, `DpopBinding`, `DpopAlgorithm` and `DpopProofInput` | `react-router`, `/session`'s cookie helpers, `jose` (optional peer) |

Install the peer: `bun add jose`.

## What it does

- **Authorization code with PKCE (S256).** The verifier, `state` and `nonce`
  are random, sealed (AES-256-GCM, keyed from your session secret) and kept
  ten minutes in a `__Host-<name>_flow_<hash of the state>` cookie
  (`HttpOnly`, `Secure`, `Path=/`, `SameSite=Lax`, no `Domain`). The verifier
  never appears in a URL. Each sign-in has its own cookie, so two tabs can sign
  in at once; a browser keeps three, and a fourth drops the oldest. A callback
  with a `state` of none of them is `state-mismatch` and clears nothing.
  `oidc.names.challenge` is the prefix of these names.
- **Discovery** from `${issuer}/.well-known/openid-configuration`, cached an
  hour; the document's `issuer` must equal yours, else `issuer-mismatch`.
- **Code exchange** with `client_secret_basic` for a confidential client
  (`clientSecret`), or `client_id` in the body for a public one.
- **The id token is validated** by `jose` against the issuer's JWKS (cached
  ten minutes, refetched once on an unknown `kid`): signature, `iss`, `aud`
  (and `azp` when there are several audiences), `exp`, `iat`, `sub`, and the
  `nonce` this sign-in sent.
- **The token cookie** `__Host-<name>` holds the id, access and refresh tokens
  sealed with the same secret: the browser cannot read or edit it.
- **Refresh** when the access token ends within `refreshSkewSeconds` (60).
  Parallel requests share one refresh (single flight), and for
  `refreshFlightMs` (10 s by default) after it a request still carrying the
  spent refresh token is answered with the rotated result, so a rotating issuer
  does not sign the user out. The flight is per process: two replicas can still
  spend one rotating refresh token twice.
- **RP-initiated logout** to the issuer's `end_session_endpoint` with
  `id_token_hint` and `post_logout_redirect_uri`.

## Set it up

```ts
// app/oidc.server.ts
import { oidcClient } from '@softistx/alxia-react-router/oidc';

export const oidc = oidcClient({
	issuer: 'https://id.example.com',
	clientId: 'my-app',
	clientSecret: process.env.OIDC_CLIENT_SECRET, // omit for a public client
	redirectUri: 'https://app.example.com/auth/callback',
	scopes: ['profile', 'email', 'offline_access'], // `openid` is always sent
	secret: process.env.SESSION_SECRET!, // 32 characters or more
	name: 'my-app_oidc',
	secure: !import.meta.env.DEV,
	postLogoutRedirectUri: 'https://app.example.com/',
});
```

Register `redirectUri` and `postLogoutRedirectUri` with the issuer. Ask for
`offline_access` (or whatever your issuer needs) to get a refresh token;
without one the cookie ends with the access token.

## The routes

```ts
// app/routes/sign-in.ts: starts the flow, keeps ?next=
import { oidc } from '~/oidc.server';
export const loader = ({ request }: { request: Request }) => oidc.signIn(request);
```

```ts
// app/routes/auth.callback.ts
import { redirect } from 'react-router';
import { OidcError } from '@softistx/alxia-react-router/oidc';
import { oidc } from '~/oidc.server';

export async function loader({ request }: { request: Request }) {
	try {
		return await oidc.callback(request); // 302 to `next`, token cookie set
	} catch (error) {
		if (error instanceof OidcError) {
			throw redirect(`/?sign-in-error=${error.code}`, { headers: error.headers });
		}
		throw error;
	}
}
```

```ts
// any protected loader
import { oidc } from '~/oidc.server';

export async function loader({ request }: { request: Request }) {
	const { claims, accessToken, headers } = await oidc.requireOidcUser(request);
	const orders = await listOrders(accessToken);
	return Response.json({ name: claims.name, orders }, { headers });
}
```

`OidcError.code` is one of `discovery-failed`, `missing-challenge`, `challenge-expired`,
`provider-error`, `issuer-mismatch`, `state-mismatch`, `missing-code`,
`token-exchange-failed`, `invalid-id-token`, `nonce-mismatch`, `acr-mismatch`, `subject-mismatch`, `refresh-failed`, `par-failed`, `revoke-failed`, `token-cookie-too-large` or `rate-limited`
(from a route's [limit](#a-limit-per-visitor-address) or the client's
[`sessionLimit`](#a-limit-per-session));
[Troubleshooting](../troubleshooting.md#the-returned-state-is-not-the-one-this-sign-in-sent-and-the-other-oidcerror-messages-oidc)
explains each.

`signIn(request, options?)` takes `{ acrValues?, prompt? }` for a step-up: `acrValues` go
out as `acr_values`, `prompt` as `prompt`. The requested values are kept in the sealed
challenge, and `callback` throws `acr-mismatch` when the id token's `acr` is missing or not
one of them. When a session was live at `signIn`, its `sub` is kept too and `callback`
throws `subject-mismatch` for another user; neither touches the live session. The thrown
error's `next` is the step-up's `next` (set once the challenge has opened; a missing or expired challenge leaves it unset), so a route can send the visitor back.

`headers` carries a `Set-Cookie` only when the tokens were just refreshed;
always pass it with the answer. `oidcUser(request)` is the same without the
redirect: it answers `null` for a signed-out visitor.

```ts
// app/routes/sign-out.ts: an action (a same-site POST), never a loader, so a link or an image cannot sign the user out
import { oidc } from '~/oidc.server';
export const action = ({ request }: { request: Request }) => oidc.logout(request);
```

### When the issuer is down

A refresh the issuer refuses (`invalid_grant`) ends the session. One it could not
answer (a network error, an aborted call, 408, 429, a 5xx or an unreadable success,
on discovery, the keys or the token endpoint) refuses nothing:
`OidcError.transient` is `true`. A 404 counts too, since a proxy answers it while
the issuer restarts, unless the token endpoint's body is an OAuth error (an
`error` field), which is a refusal. Once the access token has ended:

- `requireOidcUser` throws that `OidcError` instead of redirecting, and leaves the
  cookie, so the next request tries again;
- `oidcUser` answers `null` and leaves the cookie too: use `requireOidcUser` where
  an outage must not look like a signed-out visitor.

Answer 503:

```ts
import { OidcError } from '@softistx/alxia-react-router/oidc';
import { data } from 'react-router';

export async function loader({ request }: { request: Request }) {
	try {
		const { claims, headers } = await oidc.requireOidcUser(request);
		return data({ name: claims.name }, { headers });
	} catch (error) {
		if (error instanceof OidcError && error.transient) {
			throw data(null, { status: 503 });
		}
		throw error;
	}
}
```

While the access token is still valid, a failed refresh of either kind keeps it.
The kept cookie holds the refresh token it had. Discovery and the keys are read
before the token call, so an outage there spends nothing. If the issuer rotated
the token before its answer was lost (an aborted call), the next refresh is
refused and the visitor signs in again. A provider that detects reuse of a
refresh token may also end the user's other sessions.

One case ends the session at once, access token valid or not: the issuer rotated
the refresh token and the new tokens could not be kept. The id token did not
verify (an unknown key, keys that could not be fetched again, another `sub`), or
the new cookie is over 4096 bytes. `requireOidcUser` redirects and clears the
cookie, `oidcUser` answers `null`, and `refresh` throws an `OidcError`
(`refresh-failed`) that is not transient, with the reason as its `cause`.

`oidcUser` and `refresh` leave that cookie in place: once `refreshFlightMs` has
passed, a request that still carries it presents the spent refresh token again.
`requireOidcUser` clears it.

Each call to the issuer (discovery, the keys, the token endpoint, a pushed
authorization request) is given `issuerTimeoutMs`, 10 seconds by default, its
body included. Past it the call fails like any outage above, and a shared
discovery or key fetch that timed out is tried again by the next request. The
app's API calls (`user.fetch`, `dpopFetch`) have no deadline, and revocation
keeps its own `revokeTimeoutMs`. The `check` of a [`sessionLimit`](#a-limit-per-session)
is held to the same deadlines. Do not set it very low: a token call aborted
after the issuer rotated the refresh token loses the new one.

The `init` your own `fetch` receives now carries a `signal` for these calls, so
a wrapper written as `init?.signal ?? AbortSignal.timeout(…)` no longer applies
its timeout to them: use `issuerTimeoutMs`.

An aborted call is an outage like any other.

### Revoking the tokens at logout

By default `logout` clears the cookie and ends the issuer's session, but the
refresh token stays valid at the issuer: a copy of the cookie keeps refreshing
until it expires. Set `revokeOnLogout: true` to revoke the tokens too (RFC 7009).
When discovery has a `revocation_endpoint`, `logout` unseals the session and
POSTs the refresh token (`token_type_hint=refresh_token`), then the access
token (`token_type_hint=access_token`). The calls authenticate exactly like
the token endpoint's (`client_secret_basic`, or `client_id` in the body for a
public client) and carry a DPoP proof when `dpop` is on.

```ts
export const oidc = oidcClient({
	// …
	revokeOnLogout: true,
	onRevokeError: (error) => console.warn('oidc revoke', error.code, error.message),
});
```

A failure never blocks the sign-out: a network error, a non-2xx answer or a
failed discovery is passed to `onRevokeError` (an `OidcError` with the code
`revoke-failed`, or `discovery-failed`), then the cookie is cleared and the
redirect sent. A revocation endpoint that does not answer is aborted after
`revokeTimeoutMs` (3 seconds by default, both calls together; a positive
finite number, else `oidcClient` throws) and reported the same way; the access token is then not attempted, so it stays valid at the
issuer until it expires. Without a `revocation_endpoint`, or without a
session cookie, nothing is called. A refresh token is revoked only when the session has one
(`offline_access`). A [`sessionLimit`](#a-limit-per-session) can skip the
revocation; `onRevokeError` then gets `rate-limited`. Its `check` shares
`revokeTimeoutMs` with the revocation.

`requireOidcUser` throws a redirect to `signInPath` (`/sign-in` by default)
with `?next=` set to the current page's path and search, through `safeNext`: a
path of this site only, never an absolute URL. On a client navigation the loader
runs on React Router's data request (`/reports.data?…&_routes=…`); `next` names
the page (`/reports?…`), as [`nextOf`](errors.md#the-page-a-request-is-for)
gives it.

## Less glue

Three helpers remove the usual wiring. A BFF that signs in with PAR and DPoP then
needs no more than this:

```ts
// app/oidc.server.ts
import { oidcClient, oidcFromEnv } from '@softistx/alxia-react-router/oidc';

export const oidc = oidcClient({
	...(await oidcFromEnv()),
	secure: !import.meta.env.DEV,
	scopes: ['profile', 'email', 'offline_access'],
	par: 'always',
	dpop: {},
	revokeOnLogout: true,
});
```

Top-level `await` needs an ES module entry (Bun and Vite's SSR build have one).
Where a module cannot await, read the settings in the entry and pass them in:

```ts
// app/oidc.server.ts, without top-level await
import { oidcClient, type OidcEnvOptions } from '@softistx/alxia-react-router/oidc';

export const createOidc = (env: OidcEnvOptions) =>
	oidcClient({ ...env, secure: !import.meta.env.DEV, scopes: ['profile', 'offline_access'] });
```

```ts
// app/routes/sign-in.ts
import { signInRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = signInRoute(oidc);
export const loader = route.loader;
```

```ts
// app/routes/auth.callback.ts: an OidcError redirects to /sign-in/failed?sign-in-error=<code>
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
export const loader = route.loader;
```

```ts
// app/routes/sign-out.ts
import { signOutRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

const route = signOutRoute(oidc);
export const action = route.action;
export const loader = route.loader;
```

```ts
// app/routes/orders.ts: a loader that calls an API as the user
import { data, type LoaderFunctionArgs } from 'react-router';
import { dpopFetch } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

export async function loader({ request }: LoaderFunctionArgs) {
	const user = await oidc.requireOidcUser(request);
	const response = await dpopFetch(oidc, user)('https://api.example.com/orders?page=2');
	return data(await response.json(), { headers: user.headers });
}
```

### `oidcFromEnv`

Reads the settings once, at start-up (it is `async`: it reads the secret files).
Every missing or malformed variable is listed in a single `OidcEnvError`
(`error.problems`), and a secret's value is never in a message. Its input is
`OidcEnvSource`, its result `OidcEnvOptions`, to spread into `oidcClient`.

| variable | |
| --- | --- |
| `OIDC_ISSUER` | required; `https:` (`http:` on loopback) |
| `OIDC_CLIENT_ID` | required |
| `OIDC_CLIENT_SECRET_FILE` or `OIDC_CLIENT_SECRET` | the secret of a confidential client; none for a public one |
| `OIDC_REDIRECT_URI` | required; `https:` (`http:` on loopback) |
| `OIDC_SESSION_SECRET_FILE` or `OIDC_SESSION_SECRET` | required, 32 characters or more |
| `OIDC_COOKIE_NAME` | `oidc` by default |
| `OIDC_POST_LOGOUT_REDIRECT_URI` | optional; `https:` (`http:` on loopback) |

`secure` is not read from the environment: pass it to `oidcClient` yourself
(`!import.meta.env.DEV` above), so a missing variable can never turn the
`Secure` cookie off.

A `_FILE` variable names a file; its trimmed content is the value (a Docker or
Kubernetes secret). The file must be readable by its owner only (no group or
other permission bit, such as `chmod 600`), else it is refused. Set one or the
other, not both. `prefix: 'SSO'` reads `SSO_*` instead; `env`, `readFile` and
`statFile` are there for tests. The default `readFile` is `Bun.file(path).text()`
(and `statFile` `Bun.file(path).stat()`), so `OIDC_*_FILE` needs Bun, or your own
`readFile` and `statFile` elsewhere. The scopes, `par`, `dpop` and the other options are not read from the
environment: pass them to `oidcClient`.

### The route helpers

Each returns the exports of a route module, so a route is one line. Every one
takes `guard(request)` to run first (refuse a host, say) by throwing.
`errorPath` and `redirectTo` must be paths of this site (a single leading `/`);
anything else is a `TypeError` when the route is made.

- `signInRoute(oidc, { limit, onLimited })`: `loader`, a redirect to the issuer; `?next=` is kept.
- `callbackRoute(oidc, { errorPath, onError, limit })`: `loader`. An `OidcError` is
  answered, never thrown, with the cookie that clears the spent challenge:
  by default a redirect to `errorPath` (`/`, no query) with `?sign-in-error=<code>`, or
  whatever `onError(error)` returns (put `error.headers` on it). Any other error is thrown.
- `signOutRoute(oidc, { origin, redirectTo })`: `action` refuses a cross-site
  request (give `origin` behind a TLS-terminating proxy), then calls `logout`.
  When discovery announces an `end_session_endpoint` the browser goes there
  with `id_token_hint`, `client_id` and `post_logout_redirect_uri`
  (RP-initiated logout); otherwise only the local session ends and the browser
  goes to `postLogoutRedirectUri` or `/`. A GET (`loader`) only redirects to
  `redirectTo` (`/`), so a link cannot sign the user out.

The option types are `SignInRouteOptions`, `CallbackRouteOptions` and
`SignOutRouteOptions`.

### A limit per visitor address

Starting a sign-in with PAR and finishing one with a code are both calls from
your server to the issuer, all from your server's one address. A visitor who
repeats them spends the budget the issuer gives your app, for everybody. Only
your app sees the visitor's address, so it can count them: give the routes a
`limit`. Without one nothing is counted, and `context` is not read.

The limit covers the start and the callback only. Refreshing a session and
signing out call the issuer too: they have their own,
[per session](#a-limit-per-session).

A `SignInLimit` has one method. It gets the address and the step, and answers
whether the visit may go on:

```ts
// app/sign-in-limit.server.ts
import type { SignInLimit } from '@softistx/alxia-react-router/oidc';

// Thirty of each step a minute per address. This counts in one process: with
// several instances, count in a store they share.
const WINDOW_MS = 60_000;
const MAX = 30;
let counts = new Map<string, number>();
let endsAt = 0;

export const signInLimit: SignInLimit = {
	check({ ip, step }) {
		const now = Date.now();
		if (now >= endsAt) {
			counts = new Map();
			endsAt = now + WINDOW_MS;
		}
		// Group IPv6 addresses by their /64 here, before counting.
		const key = `${step} ${ip ?? 'unknown'}`;
		const count = (counts.get(key) ?? 0) + 1;
		counts.set(key, count);
		if (count <= MAX) return { allowed: true };
		return { allowed: false, retryAfterSeconds: (endsAt - now) / 1000 };
	},
};
```

```ts
// app/routes/auth.callback.ts
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';
import { signInLimit } from '../sign-in-limit.server';

const route = callbackRoute(oidc, { limit: signInLimit });
export const loader = route.loader;
```

Give the same `limit` to `signInRoute`. The loader now reads `context`, so call
it with its whole args (`export const loader = route.loader`, or
`(args) => route.loader(args)`).

What a refused visit does:

- The check runs after `guard` and before any call to the issuer, discovery
  included. A prefetch of the sign-in route is refused first and is not counted.
- A callback is counted only once it matches a sign-in this browser started:
  its flow cookie, `state`, `iss` and `code`. A request with no cookie, a forged
  `state` or the issuer's `error=` answer calls nobody and spends nothing, so
  another page that loads your callback URL cannot use up a visitor's budget. A
  replay of a matching callback is counted.
- A start another site makes without navigating there (an image, a frame, a
  `fetch`) gets an empty `403` and is not counted. It is told by
  `Sec-Fetch-Site`, `Sec-Fetch-Mode` and `Sec-Fetch-Dest`.
- `signInRoute` answers an empty `429` with `Retry-After` and
  `Cache-Control: no-store`, or what `onLimited(error)` returns.
- `callbackRoute` treats it as any refusal: `onError(error)`, else a redirect to
  `errorPath?sign-in-error=rate-limited`. The challenge cookie is kept and the
  code is not spent. The default redirect replaces the callback URL, so after
  the wait the visitor goes back to it or starts again.
- The `OidcError` has the code `rate-limited`, `transient: true` and
  `retryAfterSeconds`: what `check` answered rounded up to whole seconds, or
  `undefined` when it gave none or not a positive number.

Before you turn it on:

- **Set the server's proxy setting right.** `ip` is what alxia says it is
  ([the client's address](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/serving.md#the-clients-address-ip),
  [behind a proxy](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/serving.md#behind-a-proxy-proxy)). Behind a proxy that is not
  declared, every visitor has the proxy's address and shares one budget; with a
  setting that believes a header anybody can write, a visitor picks their own
  address. The routes never read a header themselves.
- **Group IPv6 by /64.** One customer usually holds a whole /64, so counting
  single addresses limits nothing.
- **Keep the limit generous.** An office or a school reaches you from one
  address.
- **Decide what a broken counter does.** A `check` that throws fails the
  request. Catch inside it and return `{ allowed: true }` to let visitors
  through while the store is down, or let it throw to stop them.
- **Some starts can still be forced.** A page elsewhere can send a visitor's
  browser to your start route as a top-level navigation, which counts; a browser
  too old to send `Sec-Fetch-*` headers can be made to count starts in any way.
  Both spend the budget of that visitor's address.
- **`ip` can be `undefined`** (the server does not know it). The example gives
  all such visits one budget.

This limits how fast one address starts and finishes sign-ins. It does not
remember which callbacks were already used: the issuer refuses a code a second
time.

If you wrap the client before handing it to `callbackRoute`, forward both
arguments: the limit runs from the second one,
`OidcCallbackOptions.beforeExchange`.

```ts
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';
import { signInLimit } from '../sign-in-limit.server';

const route = callbackRoute(
	{ callback: (request, options) => oidc.callback(request, options) },
	{ limit: signInLimit },
);
export const loader = route.loader;
```

A wrapper that drops it fails the first sign-in it lets through, with
[`sign-in limit: the client never ran it`](../troubleshooting.md#sign-in-limit-the-client-never-ran-it-a-wrapper-of-callback-must-forward-the-second-argument).
To limit a callback route of your own, pass `beforeExchange` yourself: it
answers an `OidcError` to refuse, or `undefined`.

### A limit per session

Refreshing a session and revoking its tokens at `logout` call the issuer from
your server's address too. A copy of a session cookie can be replayed: once its
access token is due, it makes a token call each time the finished flight is
forgotten (`refreshFlightMs`), and each sign-out with it revokes again. Give the
client a `sessionLimit` to count these calls for each copy of a session. Without
one nothing is counted.

It is an option of the client, not of a route, because a refresh also runs
outside a loader (`dpopFetch`, `oidc.refresh`, a middleware). A `SessionLimit`
has one method. It gets a `key` and the `call`, `'refresh'` or `'sign-out'`, and
answers as a `SignInLimit` does:

```ts
// app/session-limit.server.ts
import type { SessionLimit } from '@softistx/alxia-react-router/oidc';

// Five of each call a minute per copy of a session. This counts in one process:
// with several instances, count in a store they share.
const WINDOW_MS = 60_000;
const MAX = 5;
let counts = new Map<string, number>();
let endsAt = 0;

export const sessionLimit: SessionLimit = {
	check({ key, call }) {
		const now = Date.now();
		if (now >= endsAt) {
			counts = new Map();
			endsAt = now + WINDOW_MS;
		}
		const id = `${call} ${key}`;
		const count = (counts.get(id) ?? 0) + 1;
		counts.set(id, count);
		if (count <= MAX) return { allowed: true };
		return { allowed: false, retryAfterSeconds: (endsAt - now) / 1000 };
	},
};
```

```ts
// app/oidc.server.ts
import { oidcClient } from '@softistx/alxia-react-router/oidc';
import { sessionLimit } from './session-limit.server';

export const oidc = oidcClient({
	issuer: 'https://id.example.com',
	clientId: 'app',
	redirectUri: 'https://app.example.com/auth/callback',
	secret: process.env.SESSION_SECRET ?? '',
	revokeOnLogout: true,
	sessionLimit,
});
```

`key` is a SHA-256 of the issuer, the client id and the token presented to the
issuer: the refresh token, or, at the sign-out of a session without one, the
access token. It holds no token and no subject in clear, and is the same for
every copy of one cookie. A rotation of the refresh token gives the session a new
key, so give the entries of a shared store an expiry.

The count is therefore per copy of the session, and a small number per window is
right: one copy needs few refreshes. A copy taken before a rotation spends its
own budget, never the live session's. Two sessions of one user never share a
count. How often a person signs in is bounded elsewhere, by the
[sign-in limit](#a-limit-per-visitor-address).

A count per copy still grows with the number of copies, one for each rotation
somebody saved. So with a `sessionLimit` the client also remembers what is spent:

- a refresh token the issuer answered `invalid_grant` for fails again with the
  same error, and neither `check` nor the issuer is asked. No other failure is
  remembered: not a network failure, a timeout, a `5xx`, a `429`, another OAuth
  error or a refusal of your own;
- a sign-out whose revocations both succeeded is not revoked again: no `check`,
  no call, nothing to `onRevokeError`. The cookie is still cleared and the
  browser still goes to the end-session endpoint. Both tokens are remembered
  together, so a new access token on the same refresh token is revoked too, and a
  revocation that failed, even in part, is tried again.

The memory belongs to the client, in its process: 10,000 entries of each kind,
the oldest dropped first, each kept for `sessionSeconds` as a SHA-256, never a
token. With several instances, or after a restart, each process learns on its
own: with N processes a dead copy can cost N calls. An issuer that refuses to
revoke access tokens (`unsupported_token_type`) never completes a revocation, so
its sign-outs are not remembered.

A refresh token stays refused in that process even if the issuer would accept it
again, for example once a disabled account is enabled again: the user signs in
again to get a new session.

What is counted:

- a refresh, once for each call that would reach the issuer. Parallel callers
  share one call and count once. A prefetch, a token that is not due and a
  finished refresh shared again count nothing. With
  [`dpop`](#dpop-rfc-9449), a counted refresh makes a
  second token request when the issuer asks for a nonce. The reads of the
  discovery document and of the issuer's keys that a refresh needs are cached and
  not counted;
- a sign-out, only when a revocation would be made: `revokeOnLogout`, a
  `revocation_endpoint` and a readable session cookie. One count covers both
  tokens.

A failed revocation is counted like any other. While the issuer's revocation
endpoint is failing, whoever holds a copy can therefore spend its count, and a
sign-out just after may skip its revocation, which `onRevokeError` reports. It
matters most with an issuer that does not rotate refresh tokens, where the copy
then keeps working: revoke the session at the issuer.

What a refusal does:

- A refresh fails with an `OidcError` with the code `rate-limited`,
  `transient: true` and `retryAfterSeconds` (and `Retry-After` in its
  `headers`). The session is not ended and the cookie is kept: a user whose
  access token is still valid goes on with it. Once it has ended,
  `requireOidcUser` throws the error and `oidcUser` answers `null`, as
  [when the issuer is down](#when-the-issuer-is-down). The same cookie works
  again after the wait.
- A sign-out still clears the cookie and still goes to the issuer's end-session
  endpoint. Only the revocation is skipped, and `onRevokeError` gets the
  `rate-limited` error: the tokens were not revoked. `logout` still reads the
  discovery document, which is cached for an hour once it has answered.

A copy of the cookie as it is now holds the same token, so it has the same key:
until the token rotates (never, with an issuer that does not rotate refresh
tokens), its replays are counted with the real user's calls, whose refresh can
then be refused and whose sign-out can skip the revocation. When that happens,
revoke the session at the issuer.

A `check` that throws, answers nothing, or does not answer in time:

- on a refresh, it is a transient `refresh-failed` (`error.cause` says what
  happened) and the session is kept. A broken counter therefore stops refreshes:
  catch inside `check` and return `{ allowed: true }` to let them through;
- on a sign-out, the revocation goes ahead, and nothing is reported: log inside
  `check`.

A refresh waits `issuerTimeoutMs` (10 seconds by default) for `check`. A sign-out
takes the wait out of `revokeTimeoutMs`: `check` gets half of it at most (1.5
seconds by default), and the revocation what is left, so never less than half.
With a very low `revokeTimeoutMs`, `check` has too little time to answer, and the
tokens are then revoked without being counted.
The call to `check` is not aborted and what it answers later is ignored: give the
call to your store its own timeout.

### `dpopFetch` and `oidc.refresh`

`dpopFetch(oidc, user, options)` is a `fetch` for calls to an API as the user.
On a DPoP-bound session each call carries `Authorization: DPoP <token>` and a
fresh proof: `htm` (the method), `htu` (the URL without its query), `ath` (the
token's hash) and `jti`. A `401` with `WWW-Authenticate: DPoP
error="use_dpop_nonce"` is signed again with the `DPoP-Nonce` it sent and
retried once; the nonce is kept per server for the next calls. On a bearer
session it sends `Authorization: Bearer` through the client's own `fetch`. A
body must be a string or bytes. Its options are `DpopFetchOptions`.

It keeps the last user it got. Before each call it asks `oidc.refresh(user)`,
which refreshes only when the access token ends within `refreshSkewSeconds`,
and from that user's own tokens, never from the request's cookie: an issuer
that rotates refresh tokens refuses the old one, which the cookie still holds
once a refresh has happened. Collect the new cookie with `onUser`:

```ts
import { data, type LoaderFunctionArgs } from 'react-router';
import { dpopFetch } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';

export async function loader({ request }: LoaderFunctionArgs) {
	let latest = await oidc.requireOidcUser(request);
	const api = dpopFetch(oidc, latest, { onUser: (user) => (latest = user) });
	const a = await (await api('https://api.example.com/a')).json();
	const b = await (await api('https://api.example.com/b')).json();
	return data({ a, b }, { headers: latest.headers });
}
```

`oidc.refresh(user, { force?, onFailure? })` is there for code that holds a user for long:
it returns `user` itself while nothing is due (or when the refresh fails and
leaves a still-valid token, after calling `onFailure` with the `OidcError`), else a new user whose `headers` hold the
`Set-Cookie`, and throws `OidcError` once the token has ended and the refresh
fails: `refresh-failed`, or `discovery-failed` or `invalid-id-token` when those
steps failed; `transient` tells an outage from a refusal. It also throws, even with a
valid access token, when the issuer rotated the refresh token and the new tokens could
not be kept ([When the issuer is down](#when-the-issuer-is-down)). With `{ force: true }` it refreshes even when nothing
is due; with no refresh token it returns `user` unchanged while the access token
is valid, and a forced refresh inside the `refreshFlightMs` window (10 s) shares
the tokens of the flight already under way. Only a user this client returned can be
refreshed: a spread copy `{ ...user }` or a user of another client is a `TypeError`.
`OidcUser.fetch` is the client's own fetcher (its `fetch` option), which `dpopFetch`
uses for a bearer call.

## Options

| option | default | |
| --- | --- | --- |
| `issuer`, `clientId`, `redirectUri` | required | |
| `clientSecret` | none | a confidential client; sent as `client_secret_basic` |
| `scopes` | `profile email` | `openid` is always added |
| `secret` | required | 32 characters or more; changing it signs everyone out |
| `name` | required | the cookies' base name; `__Host-` is added when `secure` |
| `secure` | required | pass `!import.meta.env.DEV`; never read from the environment |
| `signInPath` | `/sign-in` | where `requireOidcUser` redirects |
| `postLogoutRedirectUri` | none | after `logout`; without it, `/` |
| `sessionSeconds` | 30 days | the token cookie's life when there is a refresh token |
| `refreshSkewSeconds` | 60 | refresh this long before the access token ends |
| `refreshFlightMs` | 10000 | parallel refreshes with one refresh token share one call this long, in ms; 0 or more, well under the access token's lifetime |
| `clockToleranceSeconds` | 30 | accepted clock difference on `exp` and `iat` |
| `algorithms` | `RS256 PS256 ES256 EdDSA` | accepted id token algorithms |
| `authorizationParams` | none | extra authorization parameters, e.g. `{ prompt: 'login' }` |
| `tokenParams` | none | extra token request parameters, sent on the code exchange and on every refresh, e.g. `{ resource: 'https://api.example' }` (RFC 8707); the flow's own parameters win; `client_id` and `client_secret` are ignored |
| `par` | `'auto'` | pushed authorization requests, see below |
| `dpop` | off | `{ alg?: 'ES256' \| 'EdDSA' }` binds the tokens to a key, see below |
| `issuerTimeoutMs` | `10000` | the most one call to the issuer may take (discovery, keys, token, PAR), and the `sessionLimit` check of a refresh, above 0 and up to 2147483647; past it, a transient `OidcError` |
| `revokeOnLogout` | `false` | revoke the refresh and access tokens at `logout`, see above |
| `revokeTimeoutMs` | `3000` | the most `logout` waits for both revocations together, and the `sessionLimit` check before them; past it the call is aborted and reported |
| `onRevokeError` | none | `(error: OidcError) => void`, called for each revocation failure at `logout` |
| `sessionLimit` | none | a limit on refresh and revocation, per copy of a session, see [above](#a-limit-per-session) |
| `fetch`, `now` | global `fetch`, `Date.now` | for tests |

## Pushed authorization requests (RFC 9126)

Some issuers refuse an authorization request that arrives as query parameters
(`invalid_request`, "pushed authorization request required"). With `par` the
relying party POSTs the request to the issuer's
`pushed_authorization_request_endpoint`, with the same client authentication as
`/token`, and redirects the browser with `client_id` and `request_uri` alone.

| `par` | |
| --- | --- |
| `'auto'` (default) | pushes when discovery says `require_pushed_authorization_requests: true`, else sends the query as before |
| `'always'` | pushes whatever discovery says; throws `par-failed` when the issuer publishes no endpoint |
| `'never'` | never pushes |

```ts
export const oidc = oidcClient({ /* … */ par: 'always' });
```

An existing app needs no change: only an issuer that requires PAR changes
behaviour. `signIn` throws `OidcError` with the code `par-failed` when the push
is refused.

## DPoP (RFC 9449)

A DPoP-bound access token is useless without the key that asked for it, so a
stolen cookie or log line is not enough to call the API. Turn it on with
`dpop`:

```ts
export const oidc = oidcClient({ /* … */ dpop: {} }); // or { alg: 'EdDSA' }
```

- `signIn` makes a key pair per sign-in (`ES256` by default). It travels in the
  sealed challenge cookie, then in the sealed token cookie with the session
  (about 300 bytes more). Because it lives in a cookie it is extractable: a
  non-extractable `CryptoKey` cannot be stored there.
- `dpop_jkt` (the key's thumbprint) is added to the authorization request, so
  the issuer binds the code to the key.
- `/token` gets a `DPoP` proof on the code exchange and on every refresh. When
  the issuer answers `400 use_dpop_nonce` with a `DPoP-Nonce` header the proof
  is signed again with that nonce and sent once more; the nonce is remembered
  per server for the next calls. A second refusal is an `OidcError`.
- The issuer decides whether the tokens are bound: only when it answers
  `token_type: DPoP` does the session keep the key and `user.dpop` is set;
  with `token_type: Bearer` the session is a plain bearer one and `user.dpop`
  is `null`.

Call an API with the user's `dpop`:

```ts
const user = await oidc.requireOidcUser(request);
// the helper sets Authorization: DPoP <token> and a DPoP proof (htm, htu without query, ath),
// and retries once on 401 WWW-Authenticate: DPoP error="use_dpop_nonce"
const response = await user.dpop!.fetch('https://api.example.com/orders?page=2');
// or sign by hand: user.dpop.headers({ method: 'GET', url }) or user.dpop.proof({ method, url, nonce? })
return data(await response.json(), { headers: user.headers });
```

With `par` and `dpop` both on, the push carries a proof too (and a `use_dpop_nonce` answer there is retried once); a refusal at the push is a `par-failed`.

A body given to `dpop.fetch` must be a string or bytes, since a stream cannot
be sent twice. `generateDpopKey` and `signDpopProof` are exported for code that
keeps its own key. A DPoP-bound token is sent as `Authorization: DPoP <token>`,
never `Bearer`.

## Testing

Pass `fetch` and `now`: a function that answers the discovery document, the
JWKS and the token endpoint in process, and a clock you move to cross the
refresh threshold. `jose`'s `generateKeyPair` and `SignJWT` sign the fake
issuer's id tokens; the package's own spec does exactly that. For PAR and DPoP the
fake issuer also answers `pushed_authorization_request_endpoint` (a `201` with a
`request_uri`) and checks the proof with `jose`'s `jwtVerify(proof, EmbeddedJWK)`.

## Limits

- The three tokens live in one cookie, which browsers cap at about 4 KB. A
  large access token or a long id token (many claims or groups) can pass it: the package then throws an `OidcError` with the code
  `token-cookie-too-large` instead of letting the browser drop the cookie (after a refresh that
  rotated the refresh token, the code is `refresh-failed` and this error is its `cause`). A
  typical set (a JWT access token, a 300-character refresh token and an id
  token with a dozen groups) is about 3 KB. Ask the issuer for fewer claims or a shorter access token.
- A refresh the issuer refuses (revoked, expired refresh token) with an access
  token already ended signs the user out; with one still valid, the request goes
  on and the next one tries again. An issuer that cannot answer signs nobody out
  ([When the issuer is down](#when-the-issuer-is-down)).
- The package refuses a discovery document whose endpoints are not `https:` (loopback `http:` is accepted for development).
- With `dpop`, the key is stored in the cookies, so a leaked cookie leaks the key
  too; DPoP still protects tokens that leak by another path (logs, a proxy).
- There is no back-channel logout or session check; `logout` ends the local
  session and the issuer's, and revokes the tokens only with `revokeOnLogout`
  (and an issuer that publishes a `revocation_endpoint`).
