# A relying party of an external OpenID Connect issuer

A BFF that signs its users in with an issuer it does not own (Keycloak,
Authentik, Google, Microsoft Entra, an in-house provider) is an OpenID
Connect *relying party*. The API's own sessions (`/session`) and a social
sign-in delegated to the API do not cover that: the code flow runs between
the BFF and the issuer. `@alxia/react-router/oidc` holds the whole flow, so
an app writes four small routes and no crypto.

| subpath | holds | imports |
| --- | --- | --- |
| `@alxia/react-router/oidc` | `oidcClient`, `OidcError`, the `OidcOptions`, `OidcClient`, `OidcUser` and `OidcErrorCode` types | `react-router`, `/session`'s cookie helpers, `jose` (optional peer) |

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
import { oidcClient } from '@alxia/react-router/oidc';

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
import { OidcError } from '@alxia/react-router/oidc';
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
`token-exchange-failed`, `invalid-id-token`, `nonce-mismatch`, `refresh-failed` or `token-cookie-too-large`;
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

`requireOidcUser` throws a redirect to `signInPath` (`/sign-in` by default)
with `?next=` set to the current path, through `safeNext`: a path of this site
only, never an absolute URL.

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
| `fetch`, `now` | global `fetch`, `Date.now` | for tests |

## Testing

Pass `fetch` and `now`: a function that answers the discovery document, the
JWKS and the token endpoint in process, and a clock you move to cross the
refresh threshold. `jose`'s `generateKeyPair` and `SignJWT` sign the fake
issuer's id tokens; the package's own spec does exactly that.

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
- There is no back-channel logout or session check; `logout` ends the local
  session and the issuer's.
