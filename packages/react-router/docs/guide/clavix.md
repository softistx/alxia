# Signing in with Clavix

A BFF that signs its users in with Clavix is an [OpenID Connect relying
party](oidc.md) with a fixed profile: pushed authorization requests, DPoP-bound
tokens, a sealed `__Host-` cookie, the API as the token's resource, and
Clavix's own refusals to word. `@softistx/alxia-react-router/clavix` is that
profile, so the UI side of an app is a few lines of wiring.

| subpath | holds | imports |
| --- | --- | --- |
| `@softistx/alxia-react-router/clavix` | `clavixRoutes`, `SessionExpired`, `isExpiredAnswer` (recognises the `answer` of a `SessionExpired`, not the error), `ClavixOriginError`, `appendSetCookies`, `rewritingFetch`, `clavixRefusalOf`, `needsReference`, `supportReference`, `isSupportReference`, `clavixNoticeOf`, `clavixToneOf`, `clavixNoticeText`, `clavixMessages`, `CLAVIX_PARAMS`, `CLAVIX_REFUSALS`, and the types `ClavixRoutesOptions`, `ClavixRoutes`, `ClavixPaths`, `ClavixLanding`, `LandingOptions`, `ClavixNotice`, `ClavixTone`, `ClavixRefusal`, `ClavixMessages`, `ClavixRelay`, `ApiUrls`, `Send` | `react-router`, `/session`'s cookie helpers, `jose` (optional peer) |
| `@softistx/alxia-react-router/clavix/react` | `ClavixNoticeAlert`, `ManagedIdentityCard` (and its `ClavixAccountRow`), `clavixNoticeReferenceOf`, and the re-exports `clavixAccountUrl`, `clavixAccountMessages`, `ClavixAccountMessages` (the last three also from `/clavix`, which stays React-free) | `react`, `@softistx/material/components` (optional peers) |

Install the peer: `bun add jose`. The subpath sits on [`/oidc`](oidc.md) and
shares its `OidcError`; it does not need `@softistx/alxia-clavix`, which is the
API side.

## What it does

- **The routes.** `/auth/clavix` starts the sign-in (PAR, PKCE, DPoP),
  `/auth/clavix/callback` finishes it, `/sign-out` revokes the tokens, clears
  the cookie and goes to Clavix's `end_session_endpoint`.
- **Provider-only by default.** When Clavix is the app's only way in, every
  "Sign in" goes straight to it: no page showing a lone button. The sign-in
  page shows only when it has something to say (below).
- **The API called as the user.** A `fetch` that signs each call with a DPoP
  proof for the API's *public* URL while the call goes to its *internal*
  address, refreshes the token before it ends, retries once on a 401 and turns
  an ended session into a `SessionExpired`.
- **Refusals worded.** The issuer's refusals become a bounded set of notices
  (cancelled, suspended, expired, down, provider, generic), each with a tone,
  an English and a French sentence, and a support reference when the visitor
  cannot fix it alone.
- **The relays.** `/media` and `/live` forwarded with `Authorization: DPoP`.

## Set it up

```ts
// app/clavix.server.ts
import { clavixRoutes } from '@softistx/alxia-react-router/clavix';

export const clavix = clavixRoutes({
	secure: !import.meta.env.DEV,
	api: {
		publicUrl: process.env.API_PUBLIC_URL ?? 'https://api.example.com',
		internalUrl: process.env.API_URL,
	},
	appOrigin: process.env.APP_ORIGIN,
	scopes: ['example:api'],
});

// Boot: a bad environment stops here, with every variable named.
await clavix.ready();
```

Mount the root middleware once. Without it, a refresh's rotated cookie is lost on every route that forgets it, and the user is
signed out after about one access-token lifetime:

```ts no-check
// app/root.tsx
import { clavix } from './clavix.server';
import type { Route } from './+types/root';

export const middleware: Route.MiddlewareFunction[] = [clavix.middleware];
```

The routes are three files:

```ts
// app/routes/auth.clavix.ts
import { clavix } from '../clavix.server';

export const loader = clavix.routes.start.loader;
```

```ts
// app/routes/auth.clavix.callback.ts
import { clavix } from '../clavix.server';

export const loader = clavix.routes.callback.loader;
```

```ts
// app/routes/sign-out.ts
import { clavix } from '../clavix.server';

export const action = clavix.routes.signOut.action;
export const loader = clavix.routes.signOut.loader;
```

Register `https://<app>/auth/clavix/callback` (and `https://<app>/sign-in` as
the post-logout address) with the Clavix client. Both default from
`appOrigin`.

### Environment

`ready()` reads and checks the environment once. A missing or malformed
variable is listed by name, never by value, in one `OidcEnvError`; a failure is
not cached, so a fixed environment is read again at the next request.

| variable | |
| --- | --- |
| `CLAVIX_ISSUER` | required, Clavix's `https:` URL (`http:` on loopback) |
| `CLAVIX_CLIENT_ID` | required |
| `CLAVIX_CLIENT_SECRET_FILE` or `CLAVIX_CLIENT_SECRET` | the secret of a confidential client |
| `CLAVIX_SESSION_SECRET_FILE` or `CLAVIX_SESSION_SECRET` | required, 32 characters or more; seals the cookie |
| `CLAVIX_REDIRECT_URI` | `<appOrigin>/auth/clavix/callback` by default |
| `CLAVIX_POST_LOGOUT_REDIRECT_URI` | `<appOrigin>/sign-in` by default |
| `CLAVIX_COOKIE_NAME` | `clavix` by default |
| `CLAVIX_AUDIENCE` | the resource (RFC 8707) the token is for; the API's `<publicUrl>/graphql` by default |

A `_FILE` variable names a file only its owner can read (`chmod 600`); see
[`oidcFromEnv`](oidc.md#oidcfromenv).

### Options

| option | |
| --- | --- |
| `secure` | required. `Secure` and `__Host-` cookies: `!import.meta.env.DEV`. It is not read from the environment, since a built `dist` has no `import.meta.env` |
| `api.publicUrl` | the API's public address, what a proof's `htu` names |
| `api.internalUrl` | what this server calls instead; omit it when the API is reached at its public address |
| `api.graphqlPath` | `/graphql`; the default resource is `publicUrl + graphqlPath` |
| `appOrigin` | a string or a function; the registered addresses default from it and sign-out checks the request against it |
| `scopes` | beside `openid`, `profile`, `email` and `offline_access`, such as the API's own scope |
| `stepUp` | `{ acrValues, prompt? }`: lets the start route ask for a stronger sign-in; see [step-up](#asking-for-a-stronger-sign-in-step-up) |
| `signInLimit` | a limit per visitor address on the start and callback routes; see [the limit](#a-limit-per-visitor-address) |
| `sessionLimit` | a limit on refresh and sign-out revocation, per copy of a session; see [the limit](#a-limit-per-session) |
| `paths` | `{ start, callback, signIn }`: `/auth/clavix`, `/auth/clavix/callback`, `/sign-in` |
| `env`, `readFile`, `statFile` | for tests |
| `fetch` | every call to Clavix and the API; the global `fetch` by default |
| `log` | `console` by default; a refusal is logged there under its reference |
| `onRevokeError` | a failed revocation at sign-out, or one `sessionLimit` skipped; the sign-out goes on |
| `refreshFlightMs` | how long, in ms, a finished refresh is shared with calls that still carry the spent refresh token; 10000 by default ([`oidcClient`'s option](oidc.md#options)) |

The client is fixed to `par: 'always'`, `dpop: {}` and `revokeOnLogout: true`.

## Asking for a stronger sign-in (step-up)

Set `stepUp` and the start route can ask Clavix for a stronger authentication, for
example when the API answers `auth.errors.second-factor-required` or an organisation
requires a second factor. Without `stepUp` nothing changes: `step-up` and `prompt`
in the URL are ignored.

```ts
import { clavixRoutes } from '@softistx/alxia-react-router/clavix';

export const clavix = clavixRoutes({
	secure: !import.meta.env.DEV,
	api: { publicUrl: process.env.API_PUBLIC_URL ?? '' },
	stepUp: {
		// Clavix issues `urn:clavix:acr:mfa` and the bare `phr`, and answers with
		// the weakest requested value the session meets: `mfa` alone accepts a
		// passkey user too (its `acr` comes back as `mfa`), `['phr']` alone
		// requires a passkey, and listing both is harmless.
		acrValues: ['urn:clavix:acr:mfa', 'phr'],
		// prompt: 'login', // always ask again, even with a live session
	},
});
```

- `/auth/clavix?step-up=1&next=/billing` forwards `acr_values` (the allow-list, space
  joined) in the pushed request. `prompt=login` is sent when `stepUp.prompt` is
  `'login'`, or when the URL has `prompt=login` on a step-up. The URL never supplies
  the values themselves.
- The callback refuses the sign-in when the id token's `acr` is missing or not one of the
  requested values (`OidcError` code `acr-mismatch`, worded as the generic refusal with
  a support reference). No session is set.
- When the visitor is already signed in, a step-up that fails keeps the session. The refusal
  (this one, `access_denied` or any other) goes to the sign-in page with the `next` the step-up
  was started for, and `landing` then shows the notice instead of redirecting a live session
  away. The `next` is kept only once the challenge cookie has opened: a missing or expired
  challenge (`expired` refusal) falls back to `/`. If the id token's `sub` differs from the live session's, the callback refuses it
  (`subject-mismatch`) and the live session stays.
- `clavix.stepUpUrl(next, { prompt })` (or the standalone `clavixStepUpUrl(next, { start, prompt })`)
  builds the start URL with a `next` checked by `safeNext`, so a refusal can link to it.
  A component imports `clavixStepUpUrl` from `@softistx/alxia-react-router/session/model`
  (it is the same function): `/clavix` is a server entry, `/session/model` pulls in no other module.

  ```tsx
  import { clavixStepUpUrl } from '@softistx/alxia-react-router/session/model';

  export function ConfirmIdentity({ next }: { next: string }) {
  	return <a href={clavixStepUpUrl(next)}>Confirm your identity</a>;
  }
  ```
- `safeNext` is exported from `@softistx/alxia-react-router/clavix` as well (it is the same
  function as in `/session/model`), for an app's mock identity or its own redirects.
- On `/oidc`, `oidcClient().signIn(request, { acrValues, prompt })` does the same.

## A limit per visitor address

The start route pushes a request to Clavix and the callback exchanges a code,
both from your server's one address. `signInLimit` lets the app count them by
the visitor's address, so that one visitor cannot spend the budget Clavix gives
the whole app on those two steps. Refreshing a session and signing out call
Clavix too: they have their own, [per session](#a-limit-per-session). It is a `SignInLimit`, the same as the OpenID Connect routes
take: see [its example and what to check before turning it on](oidc.md#a-limit-per-visitor-address)
(the server's proxy setting, IPv6 by /64, a generous limit, a counter that
fails).

```ts
// app/clavix.server.ts
import { clavixRoutes } from '@softistx/alxia-react-router/clavix';
import { signInLimit } from './sign-in-limit.server';

export const clavix = clavixRoutes({
	secure: !import.meta.env.DEV,
	api: { publicUrl: 'https://api.example.com' },
	signInLimit,
});
```

`check` gets `step: 'start'` or `'callback'`. It runs before any call to Clavix.
A prefetch of the start route is not counted, a step-up start is. A callback is
counted only once it matches a sign-in this browser started, so a forged one
spends nothing. A start another site makes without navigating there (an image, a
frame) gets an empty `403` and is not counted; a forced top-level navigation
still counts, as does any start from a browser that sends no `Sec-Fetch-*`
headers.

A refused visit lands on the sign-in page like any refusal
(`?clavix-error=down`). Unlike other refusals it is logged with `log.info`, not
`log.warn`, so that repeated visits do not fill the warnings; a logger with no
`info` gets no line. `landing` shows the page instead of sending the visitor back
to Clavix:

- a refused start keeps its `?next=` (a path of this site). A refused step-up
  start loses `step-up=1`, so the page's link signs in without it and the
  refused action asks again;
- a refused callback clears no cookie and spends no code. The redirect replaces
  the callback URL, so after the wait the visitor goes back to it or signs in
  again.

Without `signInLimit` nothing is counted, and the loaders read no `context`.

## A limit per session

`sessionLimit` counts the refreshes and the sign-out revocations of each copy
of a session, so that a replayed copy of a cookie cannot spend the budget Clavix
gives the whole app. It is a `SessionLimit`, the same as `oidcClient` takes: see
[its example, its key and what is counted](oidc.md#a-limit-per-session).

```ts
// app/clavix.server.ts
import { clavixRoutes } from '@softistx/alxia-react-router/clavix';
import { sessionLimit } from './session-limit.server';

export const clavix = clavixRoutes({
	secure: !import.meta.env.DEV,
	api: { publicUrl: 'https://api.example.com' },
	sessionLimit,
});
```

- A refused refresh is treated like an outage of Clavix, never as an ended
  session: no cookie is cleared, a call that needs a new token fails with a
  transient `rate-limited` `OidcError`, and the sign-in page shows its `down`
  notice.
- A dead copy of a cookie costs Clavix one call, not one per replay: a refused
  refresh token and a completed revocation are
  [remembered](oidc.md#a-limit-per-session) by each process.
- A refused sign-out still signs the user out here and at Clavix; only the
  revocation is skipped. Without an `onRevokeError` of yours, it is logged with
  `log.info`, not `log.warn`.

Without `sessionLimit` nothing is counted.

## Come back after signing out

A page that offers "Not you? Sign out" names the page the person came for, and
they land on it after signing in again:

```tsx
import { useSignOut } from '@softistx/alxia-react-router/session/react';

export function NotYou() {
	const { signOut, busy } = useSignOut({ next: '/invitations/42' });
	return (
		<button type="button" disabled={busy} onClick={() => signOut()}>
			Not you? Sign out
		</button>
	);
}
```

The sign-out action reads `next` from the JSON body. The provider's
post-logout redirect cannot carry it, so it waits in the signed-out cookie
(`__Host-<name>_signed_out`, 120 seconds), and `landing` puts it on the sign-in
page as `?signed-out=1&next=…`, so the sign-in button keeps it. A `next` already
in the sign-in URL wins.

The action keeps only a path of this site (`safeNext`), checked again when the
cookie is read. Anything else, `/`, a body that is not JSON, or a path over 3500
characters once percent-encoded is dropped: the sign-out goes on, with no
`next`.

## The sign-in page

```ts
// app/routes/sign-in.tsx
import { data } from 'react-router';
import type { Route } from './+types/sign-in';
import { clavix } from '../clavix.server';

export async function loader({ request }: Route.LoaderArgs) {
	// Throws the redirect when the page is not shown.
	const { headers, ...page } = await clavix.landing(request);
	return data(page, { headers });
}
```

`landing` decides, in this order:

1. A signed-in visitor goes to `next` (a path of this site; anything else is
   `/`).
2. A session cookie that no longer opens (its refresh token is gone) is
   cleared, so `/` stops sending the visitor back.
   A session Clavix could not refresh just now (an outage, not a refusal) is
   kept: the page shows the `down` notice and does not redirect.
3. The signed-out cookie that sign-out sets (the end-session redirect cannot
   carry a query) becomes `?signed-out=1`: a reload keeps the page instead of
   sending the visitor to Clavix, whose single sign-on would sign them straight
   back in. The `next` the sign-out posted comes back with it (see
   [Come back after signing out](#come-back-after-signing-out)).
4. With nothing to say, a document redirect (`redirectDocument`) to
   `/auth/clavix?next=…`.

The page stays, and `landing` returns what to show, when:

| it has to say | URL | `notice.kind` |
| --- | --- | --- |
| the visitor signed out | `?signed-out=1` | `signed-out`, with `endSessionUrl` for a "Leave Clavix" link |
| the session ended | `?expired=1` | `session-expired` |
| a sign-in was refused | `?clavix-error=<kind>[&ref=XXXX-XXXX]` | `cancelled`, `suspended`, `expired`, `down`, `provider` or `generic`, with a `reference` for the last three |
| other methods exist | | none: pass `{ otherMethods: true }` |
| the app's own state | | none: pass `{ speakingParams: ['spent'] }` |

Only the bounded set is read from the URL: a crafted `clavix-error` or `ref`
shows nothing. A refusal is never redirected away, since a loop would hide the
error.

The page itself stays in the app, because it is the app's UI and i18n.
`ClavixNoticeAlert` (`/clavix/react`, on `@softistx/material`) draws the notice:
one `Alert` in the tone of `clavixToneOf`, the sentence, the copyable support
reference of a refusal and, after a sign-out, the « Leave Clavix »
link:

```tsx
// file: app/routes/sign-in.tsx
import { clavixMessages } from '@softistx/alxia-react-router/clavix';
import { ClavixNoticeAlert } from '@softistx/alxia-react-router/clavix/react';
import { AuthCard } from '@softistx/material/auth';
import type { Route } from './+types/sign-in';

export default function SignIn({ loaderData }: Route.ComponentProps) {
	const { notice, startHref, endSessionUrl } = loaderData;
	const words = clavixMessages.en;
	return (
		<AuthCard icon={<ClavixMark />} title={words.continue}>
			<ClavixNoticeAlert
				notice={notice}
				endSessionUrl={endSessionUrl}
				messages={words}
			/>
			<a href={startHref}>{words.continue}</a>
		</AuthCard>
	);
}
```

It renders nothing for a `null` notice. The words come from `messages`
(`clavixMessages.en` or `.fr`, or your own `ClavixMessages`).

**Inside `AuthCard`'s own notice slot.** `AuthCard` and `AccountFrame` draw
a notice and its support reference themselves (`notice`, `noticeTone`,
`noticeReference`, `@softistx/material` 3.357.0 and later). Use
`ClavixNoticeAlert` in the card's content, or feed the slot from the same
helpers, so the copyable reference is material's and not markup of yours:

```tsx no-check
// schematic: the props of the AuthCard in the sign-in component
import {
	clavixMessages,
	clavixNoticeText,
	clavixToneOf,
} from '@softistx/alxia-react-router/clavix';
import { clavixNoticeReferenceOf } from '@softistx/alxia-react-router/clavix/react';

const words = clavixMessages.en;
<AuthCard
	notice={notice ? clavixNoticeText(notice, words).text : null}
	noticeTone={notice ? clavixToneOf(notice) : undefined}
	noticeReference={clavixNoticeReferenceOf(notice)}
/>;
```

`clavixNoticeReferenceOf` is for a page whose card draws the reference itself
(material's `AuthCard` or `AccountFrame` `noticeReference`, with
`clavixNoticeText` for the sentence); `ClavixNoticeAlert` already draws the
reference, with a copy button named by `messages.copyReference` (« Copy
reference », « Copier la référence »), so with it you pass nothing to
`noticeReference`.

If you would rather word the notice yourself, `clavixNoticeText` gives the
sentence and the reference line, and `clavixToneOf` the tone.

The sign-in button is a link (a GET), since a content security policy's
`form-action` may refuse a form posting to Clavix. `AuthCard`'s `icon` prop
(`@softistx/material` 3.353.0 and later) carries the provider's mark.

## The account page

When the identity lives in Clavix, the account page shows it read-only and
sends the user to Clavix to change it. `ManagedIdentityCard` (`/clavix/react`)
is that card: the avatar, the name and e-mail, a `tonal` « Manage in Clavix »
action that opens the hosted account page in a new tab, and a muted line saying
the name, e-mail and picture are changed there. It has no Edit button. In a card narrower than 24rem the avatar sits
above the name and e-mail, beside them otherwise.

Two optional props say the rest of what an account page says, both read-only:

| prop | what it shows |
| --- | --- |
| `emailVerified` | `false` puts a warning badge (« Not confirmed ») beside the e-mail, on its own line when there is no room. `true` or left out: nothing. No badge without an e-mail. |
| `rows` | `'password'` and `'deletion'` (« Account deletion »), one row each, saying it is managed in Clavix, in the order given. None by default. |

Pass the `email_verified` claim of the signed-in user as `emailVerified`. The
badge and the rows' words are `emailUnverified`, `password`, `deletion` and
`managedInClavix` of `ClavixAccountMessages`. They are optional, so a language
of your own written without them still type-checks and shows the English ones.

The action goes to `clavixAccountUrl(issuer)` by default. An app that links
another account page (a security-settings address its API returns) passes
`href`; it must be an absolute `http:` or `https:` address. `href` defaults to
`clavixAccountUrl(issuer)` when it is `undefined`; `null`, an empty string or
an invalid value leaves out the action (it is then no fallback to the issuer).

```tsx
// file: app/routes/account.tsx
import { clavixAccountMessages } from '@softistx/alxia-react-router/clavix';
import { ManagedIdentityCard } from '@softistx/alxia-react-router/clavix/react';
import { viewer } from '../viewer.server';
import type { Route } from './+types/account';

export async function loader({ request }: Route.LoaderArgs) {
	const user = await viewer(request);
	// `securityUrl`: optional, an account page the API returns instead of `<issuer>/account`
	const securityUrl: string | null = null;
	return { user, issuer: process.env.CLAVIX_ISSUER ?? null, securityUrl };
}

export default function Account({ loaderData }: Route.ComponentProps) {
	const { user, issuer, securityUrl } = loaderData;
	return (
		<ManagedIdentityCard
			name={user.name}
			email={user.email}
			emailVerified={user.emailVerified}
			rows={['password', 'deletion']}
			picture={user.picture}
			issuer={issuer}
			href={securityUrl ?? undefined}
			messages={clavixAccountMessages.en}
		/>
	);
}
```

`clavixAccountUrl(issuer)` (also from `/clavix`, for a loader or a menu link):

```ts
// file: app/account-link.ts
import { clavixAccountUrl } from '@softistx/alxia-react-router/clavix';

/** The address of the « Manage in Clavix » entry of an account menu, or `null`. */
export function managedAccountLink(issuer: string | undefined): string | null {
	return clavixAccountUrl(issuer);
}
```

It is `<issuer>/account`, with the issuer's path kept and its trailing slash,
query and fragment dropped. It is `null` for a missing or invalid issuer and
for any scheme but `http:` and `https:` (never `javascript:`); the card then
leaves its action out. The link opens a new tab with
`rel="noopener noreferrer"`, an `aria-hidden` icon and a screen-reader
« opens in a new tab ». `clavixAccountMessages` holds the English and French
words (`title`, `name`, `email`, `empty`, `managed`, `manage`, `opensInNewTab`).

Both components are `@softistx/material` components: install it (3.357.0 or
later; it is an optional peer) and load its stylesheet as for any screen.

## Calling the API as the user

```ts
// app/routes/orders.tsx
import { SessionExpired } from '@softistx/alxia-react-router/clavix';
import { OidcError } from '@softistx/alxia-react-router/oidc';
import { data } from 'react-router';
import { clavix } from '../clavix.server';
import type { Route } from './+types/orders';

// The refreshed cookie is added by clavix.middleware, mounted in app/root.tsx.
export async function loader({ request }: Route.LoaderArgs) {
	const send = clavix.sendOf(request);
	try {
		const response = await send(clavix.apiUrl(), {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ query: '{ viewer { id } }' }),
		});
		return response;
	} catch (error) {
		// A GET goes to /sign-in?next=…&expired=1, any other method gets a 401 `session-expired`.
		if (error instanceof SessionExpired) return error.answer;
		// Clavix could not answer: the visitor stays signed in.
		if (error instanceof OidcError && error.transient) {
			throw data(null, { status: 503 });
		}
		throw error;
	}
}
```

`sendOf(request)` is a `fetch` for one request's calls:

- Pass it the **public** URL (`clavix.apiUrl()`); the call is signed for it and
  sent to `api.internalUrl`. A proof for the internal address would not match
  the `htu` the API checks.
- It refreshes the token before it ends, signs again on `use_dpop_nonce`, and
  on a 401 that remains forces one refresh and retries once.
- A refresh the issuer refuses, or no session, throws `SessionExpired`, whose `answer`
  is a redirect to the sign-in page (a GET) or a 401 JSON (anything else);
  `sendOf(request, { expired })` gives another answer. Any other answer, a 503
  included, is returned as it is: an unreachable API is never a sign-out.
- A refresh Clavix could not answer (a network error, an aborted call, 408, 429,
  a 5xx, or a 404 that is not an OAuth error) is not a sign-out either: once the
  token has ended, the call throws the `OidcError`, whose `transient` is `true`,
  and the cookie is kept. Answer 503, as above. Each call to Clavix is given
  `issuerTimeoutMs` (10 seconds; an option of `clavixRoutes`), past which it
  counts as not answered; the app's API calls have no deadline
  ([When the issuer is down](oidc.md#when-the-issuer-is-down)).
- The refreshed cookie rides on the response; [mount the root middleware](#the-refreshed-cookie-on-every-response)
  once and no route has to add it.

A call to any address other than `api.publicUrl` or `api.internalUrl` (a
lookalike host, a `user@host` trick, another port or scheme) throws
`ClavixOriginError` before anything is signed: a DPoP-bound token never goes to
another origin. `sendOf` does not follow a redirect either (`redirect: 'manual'`: a 3xx comes back as is). The relays' `fetch` checks the origin the same way; the upstream the app passes it must not follow redirects to another origin.

### The viewer, without the plumbing

A GraphQL client that turns every error from `fetch` into a 503 hides the
`SessionExpired`. `clavix.viewer(request, load)` takes the plumbing: you write
only the query, as `load(send)`.

```ts
// app/session.server.ts, in the middleware or a loader
import { clavix } from './clavix.server';
import { viewerOf } from './viewer.server'; // the app's own query: (send) => Promise<Viewer | null>

export const viewer = (request: Request) => clavix.viewer(request, viewerOf);
```

It returns `null` without a session (`load` does not run), runs `load` once per
request (a second call with the same `load` gets the same answer; another `load` runs), and, when the session ended,
throws the request's answer, a redirect to sign-in for a GET, **even when your
client swallowed the `SessionExpired`** into an error of its own. In an outage it
throws the transient `OidcError` the same way, whether your client swallowed it,
wrapped it or answered `null`: answer 503. Any other
error is rethrown and not kept. The refreshed cookies reach the response through
[the root middleware](#the-refreshed-cookie-on-every-response).

### The refreshed cookie on every response

A refresh rotates the refresh token, and the provider treats a spent one that is
presented again as a theft and revokes the grant. So the rotated cookie must reach
the browser on **every** response of a request that refreshed, whichever route
answered. Doing it route by route loses the cookie the first time a route
forgets, and the user is signed out after about one access-token lifetime. Mount
the middleware once instead:

```ts
// app/root.tsx
import { clavix } from './clavix.server';
import type { Route } from './+types/root';

export const middleware: Route.MiddlewareFunction[] = [clavix.middleware];
```

It awaits the rest of the chain, then adds the `Set-Cookie` of the rotation the
request made to the response it returns. That response is then one user's, so its
`Cache-Control` becomes `private, no-store` unless it already says `private` or
`no-store`: a shared cache never stores the cookie.

What it covers:

- the same `Request` reaches the middleware and the loaders and actions, so the
  refresh a loader started is the one the middleware sees;
- documents, `.data` requests, resource routes, and a redirect or response a
  route threw are all covered;
- it adds nothing when the response already sets the session cookie: a route that
  still calls `withRefreshedCookies` (migrate at your pace) gets the cookie once,
  and a sign-out or an ended session, which clear it, are never followed by a
  refreshed one;
- it starts no refresh and calls neither the issuer nor the API: a request that
  never reads the session, or has none, is answered exactly as before.

**Limit:** a cookie is a header, and a header cannot change once the response has
started to stream. A refresh that first happens in a deferred promise, after the
page's shell was sent, is not added. Read the session in a loader that is
awaited, such as the root's `viewer`, and the refresh is done before the first
byte.

`withRefreshedCookies` and `refreshedCookies` stay for a route that answers
outside the router, or an app that does not mount the middleware.

`userOf(request)` gives the signed-in user (`claims`, `accessToken`, …) or
`null`, read once per request. It also answers `null` while Clavix cannot refresh
an ended token, with the cookie kept: protect a page with `viewer` or `sendOf`
where an outage must not look like a signed-out visitor. `hasSession(request)` only looks at the cookie
header. `clearCookie()` is the `Set-Cookie` that ends a cookie that no longer
opens.

A session also ends when Clavix rotated the refresh token and the new tokens
could not be kept ([When the issuer is down](oidc.md#when-the-issuer-is-down)).
`userOf`, `viewer`, `sendOf` and the relays leave that cookie in place, so once
`refreshFlightMs` has passed a request presents the spent token again: put
`clearCookie()` on the response of your sign-in page to remove it (`landing`
already does).

## Relays for `/media` and `/live`

The relay libraries put the session's access token in `Authorization: Bearer`;
`clavix.relay.fetch` turns that into `Authorization: DPoP` with a proof for the
public URL, and signs again once on `use_dpop_nonce`, keeping the API's nonce
for the next call. A body is sent again only when its `Content-Length` declares
at most 1 MiB; a larger or unsized upload is never held in memory and answers
401, so the next attempt, signed with the kept nonce, is the one that passes. A
call whose user is not found is answered 401, never forwarded with a bare bearer
token.

While Clavix cannot refresh an ended token, the session is not over: `tokenOf`
and `liveTokenOf` throw the transient `OidcError`, `fetch` answers 503, and the
media, account picture and subscription relays of this package answer 503
(never 401), with the cookie kept. A relay of your own that calls `tokenOf`
catches that error and answers 503.

```ts
// app/routes/media.ts
import { proxyMediaRead, proxyMediaWrite, type MediaProxyOptions } from '@softistx/alxia-react-router/media';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { clavix } from '../clavix.server';

const optionsOf = (request: Request): MediaProxyOptions => ({
	api: 'https://api.internal:3000', // the same address as `api.internalUrl`, so the proof's `htu` is rewritten
	kinds: { avatars: { maxBytes: 512 * 1024 } },
	getToken: (incoming) => clavix.relay.tokenOf(incoming),
	// signs each upstream call with DPoP; `request` finds the user
	fetch: clavix.relay.fetch((upstream) => fetch(upstream), request),
});

export const loader = (args: LoaderFunctionArgs) => proxyMediaRead(args, optionsOf(args.request));
export const action = (args: ActionFunctionArgs) => proxyMediaWrite(args, optionsOf(args.request));
```

A relay built once for every call (`/live`) is not given the request: take its
token with `liveTokenOf(request)`, which remembers the request under the
token's hash, and call `forget(request)` when the relay has answered.

## The user is `(issuer, subject)`

`ClavixPrincipal.issuer` and `subject` (on the API, with
[`@softistx/alxia-clavix`](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/principal-and-scopes.md))
are the identity key, and `@softistx/notify` keys its push subscriptions and
notices on exactly `(principal.issuer, principal.subject)`. On the BFF the same
pair is `userOf(request)`'s `claims.iss` and `claims.sub`.

## What stays in the app

- The sign-in page and its button, with the app's i18n and design system
  (this guide's snippets are the starting point), and the account page around
  `ManagedIdentityCard`.
- The viewer's GraphQL query, `(send) => Promise<Viewer | null>`, which needs
  the app's document and client; `clavix.viewer` runs it.
- Linking an existing account, or any other sign-in method the app keeps
  (pass `otherMethods: true`).
- Forwarding webhooks and a machine client.

## Limits

- `api.internalUrl` rewrites the *client's* calls. The API verifying a proof
  against its public address behind its own proxy is the API's setting
  (the `CLAVIX_API_ORIGIN` variable of `clavixEnv` in `@softistx/alxia-clavix`),
  not this package's.
- The sign-out action leaves for Clavix's `end_session_endpoint` with the
  session's `id_token_hint`, so Clavix ends its own session without asking. The
  « Leave Clavix » link of the signed-out page (`endSessionUrl`) has no
  token left to send: Clavix then shows its confirmation page and ends nothing
  until the visitor confirms.
- The messages cover English and French; any other language words the
  `notice.kind` itself.
- The relays hash the token with `Bun.CryptoHasher`, so `/clavix` runs on Bun,
  as the rest of the stack does.

See also: [A relying party of an OpenID Connect issuer](oidc.md), and the
[troubleshooting](../troubleshooting.md).
