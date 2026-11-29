# A relying party of an external OpenID Connect issuer

A BFF that signs its users in with an issuer it does not own (Keycloak,
Authentik, Google, Microsoft Entra, an in-house provider) is an OpenID
Connect *relying party*. The API's own sessions (`/session`) and a social
sign-in delegated to the API do not cover that: the code flow runs between
the BFF and the issuer. `@softistx/alxia-react-router/oidc` holds the whole flow, so
an app writes four small routes and no crypto.

| subpath | holds | imports |
| --- | --- | --- |
| `@softistx/alxia-react-router/oidc` | `oidcClient`, `oidcFromEnv`, `signInRoute`, `callbackRoute`, `signOutRoute`, `dpopFetch`, `OidcEnvError`, `OidcError`, `generateDpopKey`, `signDpopProof`, the `OidcOptions`, `OidcClient`, `OidcUser`, `OidcErrorCode`, `DpopKey`, `DpopBinding`, `DpopAlgorithm` and `DpopProofInput` types | `react-router`, `/session`'s cookie helpers, `jose` (optional peer) |

Install the peer: `bun add jose`.

## What it does

- **Authorization code with PKCE (S256).** The verifier, `state` and `nonce`
  are random, sealed (AES-256-GCM, keyed from your session secret) and kept
  ten minutes in a `__Host-<name>_flow` cookie (`HttpOnly`, `Secure`,
  `Path=/`, `SameSite=Lax`, no `Domain`). The verifier never appears in a URL.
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
  Parallel requests share one refresh (single flight), and for ten seconds
  after it a request still carrying the spent refresh token is answered with
  the rotated result, so a rotating issuer does not sign the user out.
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
`token-exchange-failed`, `invalid-id-token`, `nonce-mismatch`, `refresh-failed`, `par-failed`, `revoke-failed` or `token-cookie-too-large`;
[Troubleshooting](../troubleshooting.md#the-returned-state-is-not-the-one-this-sign-in-sent-and-the-other-oidcerror-messages-oidc)
explains each.

`headers` carries a `Set-Cookie` only when the tokens were just refreshed;
always pass it with the answer. `oidcUser(request)` is the same without the
redirect: it answers `null` for a signed-out visitor.

```ts
// app/routes/sign-out.ts: an action (a same-site POST), never a loader, so a link or an image cannot sign the user out
import { oidc } from '~/oidc.server';
export const action = ({ request }: { request: Request }) => oidc.logout(request);
```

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
(`offline_access`).

`requireOidcUser` throws a redirect to `signInPath` (`/sign-in` by default)
with `?next=` set to the current path, through `safeNext`: a path of this site
only, never an absolute URL.

## Less glue

Three helpers remove the usual wiring. A BFF that signs in with PAR and DPoP then
needs no more than this:

```ts
// app/oidc.server.ts
import { oidcClient, oidcFromEnv } from '@softistx/alxia-react-router/oidc';

export const oidc = oidcClient({
	...(await oidcFromEnv()),
	scopes: ['profile', 'email', 'offline_access'],
	par: 'always',
	dpop: {},
	revokeOnLogout: true,
});
```

```ts
// app/routes/sign-in.ts
import { signInRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '~/oidc.server';
export const { loader } = signInRoute(oidc);
```

```ts
// app/routes/auth.callback.ts: an OidcError redirects to /sign-in/failed?sign-in-error=<code>
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '~/oidc.server';
export const { loader } = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
```

```ts
// app/routes/sign-out.ts
import { signOutRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '~/oidc.server';
export const { action, loader } = signOutRoute(oidc);
```

```ts
// any loader
import { dpopFetch } from '@softistx/alxia-react-router/oidc';

const user = await oidc.requireOidcUser(request);
const response = await dpopFetch(user)('https://api.example.com/orders?page=2');
return data(await response.json(), { headers: user.headers });
```

### `oidcFromEnv`

Reads the settings once, at start-up (it is `async`: it reads the secret files).
Every missing or malformed variable is listed in a single `OidcEnvError`
(`error.problems`), and a secret's value is never in a message.

| variable | |
| --- | --- |
| `OIDC_ISSUER` | required; `https:` (`http:` on loopback) |
| `OIDC_CLIENT_ID` | required |
| `OIDC_CLIENT_SECRET_FILE` or `OIDC_CLIENT_SECRET` | the secret of a confidential client; none for a public one |
| `OIDC_REDIRECT_URI` | required, an absolute URL |
| `OIDC_SESSION_SECRET_FILE` or `OIDC_SESSION_SECRET` | required, 32 characters or more |
| `OIDC_COOKIE_NAME` | `oidc` by default |
| `OIDC_SECURE` | `true` by default; `false` for development over http (the `__Host-` prefix is then dropped) |
| `OIDC_POST_LOGOUT_REDIRECT_URI` | optional |

A `_FILE` variable names a file; its content, without the trailing newline, is
the value (a Docker or Kubernetes secret). Set one or the other, not both.
`prefix: 'SSO'` reads `SSO_*` instead; `env` and `readFile` are there for tests.
The scopes, `par`, `dpop` and the other options are not read from the environment:
pass them to `oidcClient`.

### The route helpers

Each returns the exports of a route module, so a route is one line. Every one
takes `guard(request)` to run first (refuse a host, say) by throwing.

- `signInRoute(oidc)`: `loader`, a redirect to the issuer; `?next=` is kept.
- `callbackRoute(oidc, { errorPath, onError })`: `loader`. An `OidcError` is
  answered, never thrown, with the cookie that clears the spent challenge:
  by default a redirect to `errorPath` (`/`) with `?sign-in-error=<code>`, or
  whatever `onError(error)` returns (put `error.headers` on it). Any other error is thrown.
- `signOutRoute(oidc, { origin, redirectTo })`: `action` refuses a cross-site
  request (give `origin` behind a TLS-terminating proxy), then calls `logout`.
  When discovery announces an `end_session_endpoint` the browser goes there
  with `id_token_hint`, `client_id` and `post_logout_redirect_uri`
  (RP-initiated logout); otherwise only the local session ends and the browser
  goes to `postLogoutRedirectUri` or `/`. A GET (`loader`) only redirects to
  `redirectTo` (`/`), so a link cannot sign the user out.

### `dpopFetch`

`dpopFetch(user)` is a `fetch` for calls to an API as the user. On a DPoP-bound
session each call carries `Authorization: DPoP <token>` and a fresh proof:
`htm` (the method), `htu` (the URL without its query), `ath` (the token's hash)
and `jti`. A `401` with `WWW-Authenticate: DPoP error="use_dpop_nonce"` is
signed again with the `DPoP-Nonce` it sent and retried once; the nonce is kept
per server for the next calls. On a bearer session it sends `Authorization:
Bearer`. A body must be a string or bytes.

A user is fixed at the moment `requireOidcUser` answered. For a call made long
after, or several calls where the access token may end between them, give a
function: it is called for each call, and `requireOidcUser` refreshes the
token when it ends within `refreshSkewSeconds`. Collect the refreshed cookie
with `onUser`:

```ts
const users: OidcUser[] = [];
const api = dpopFetch(() => oidc.requireOidcUser(request), { onUser: (u) => users.push(u) });
await api('https://api.example.com/a');
await api('https://api.example.com/b');
return data(result, { headers: users.at(-1)?.headers });
```

## Options

| option | default | |
| --- | --- | --- |
| `issuer`, `clientId`, `redirectUri` | required | |
| `clientSecret` | none | a confidential client; sent as `client_secret_basic` |
| `scopes` | `profile email` | `openid` is always added |
| `secret` | required | 32 characters or more; changing it signs everyone out |
| `name` | required | the cookies' base name; `__Host-` is added when `secure` |
| `secure` | required | pass `!import.meta.env.DEV` |
| `signInPath` | `/sign-in` | where `requireOidcUser` redirects |
| `postLogoutRedirectUri` | none | after `logout`; without it, `/` |
| `sessionSeconds` | 30 days | the token cookie's life when there is a refresh token |
| `refreshSkewSeconds` | 60 | refresh this long before the access token ends |
| `clockToleranceSeconds` | 30 | accepted clock difference on `exp` and `iat` |
| `algorithms` | `RS256 PS256 ES256 EdDSA` | accepted id token algorithms |
| `authorizationParams` | none | extra authorization parameters, e.g. `{ prompt: 'login' }` |
| `tokenParams` | none | extra token request parameters, sent on the code exchange and on every refresh, e.g. `{ resource: 'https://api.example' }` (RFC 8707); the flow's own parameters win; `client_id` and `client_secret` are ignored |
| `par` | `'auto'` | pushed authorization requests, see below |
| `dpop` | off | `{ alg?: 'ES256' \| 'EdDSA' }` binds the tokens to a key, see below |
| `revokeOnLogout` | `false` | revoke the refresh and access tokens at `logout`, see above |
| `revokeTimeoutMs` | `3000` | the most `logout` waits for both revocations together; past it the call is aborted and reported |
| `onRevokeError` | none | `(error: OidcError) => void`, called for each revocation failure at `logout` |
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
  `token-cookie-too-large` instead of letting the browser drop the cookie. A
  typical set (a JWT access token, a 300-character refresh token and an id
  token with a dozen groups) is about 3 KB. Ask the issuer for fewer claims or a shorter access token.
- A refresh that fails (revoked, expired refresh token) with an access token
  already ended signs the user out; with one still valid, the request goes on
  and the next one tries again.
- The package refuses a discovery document whose endpoints are not `https:` (loopback `http:` is accepted for development).
- With `dpop`, the key is stored in the cookies, so a leaked cookie leaks the key
  too; DPoP still protects tokens that leak by another path (logs, a proxy).
- There is no back-channel logout or session check; `logout` ends the local
  session and the issuer's, and revokes the tokens only with `revokeOnLogout`
  (and an issuer that publishes a `revocation_endpoint`).
