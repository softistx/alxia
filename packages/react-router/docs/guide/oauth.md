# The consent screen of an OAuth server

An app that is the OAuth server of other apps (`@softistx/janus-oauth`) asks its
viewer, on one screen, whether a client may act for them. The API serves the
three calls (`oauthRequest`, `approveOAuthRequest`, `denyOAuthRequest` of
`@softistx/janus-oauth/graphql`); the decision logic around them is the same in
every app, so `@softistx/alxia-react-router` holds it. The screen itself (the card, the
words, the scopes' labels) stays yours.

Two subpaths, so a page never loads the server side:

| subpath | holds | imports |
| --- | --- | --- |
| `@softistx/alxia-react-router/oauth` | `oauthConsent`, `consentShouldRevalidate`, `oauthGrants`, `requestIdOf`, `followableRedirect`, the [request binding](#bind-the-request-to-the-browser) (`boundConsentRequest`, `consentBindingOf`, `consentRequestOf`, `consentBindingCookie`, `consentCookieName`, `CONSENT_COOKIE`, `CONSENT_COOKIE_PLAIN`, `CONSENT_PATH`, `CONSENT_REQUEST_HEADER`, `CONSENT_COOKIE_MAX_AGE`, the `ConsentBinding` type), `isRouteRefusal`, `routeRefusalStatus`, the `RouteRefusal`, `DataRefusal`, `ConsentAnswer` and `RevokeResult` and `ConsentBound` types | `react-router` (its only package) |
| `@softistx/alxia-react-router/oauth/react` | `useConsent` | `react`, `react-router` |

## The route's server side

`oauthConsent` takes your GraphQL calls and returns the route's `loader` and
`action`. It does not import a GraphQL client: you pass the three operations
as functions, typed by your own generated documents.

```ts
// app/routes/oauth/consent.tsx
import { alxiaOf } from '@softistx/alxia-react-router';
import { consentShouldRevalidate, oauthConsent } from '@softistx/alxia-react-router/oauth';
import type { Route } from './+types/consent';

const consent = oauthConsent({
	json, // your jsonActions()
	errors, // your createApiErrors(...)
	// a guest is redirected to sign in and brought back to this address
	viewer: (request) => requireViewer(request),
	caller: (request) => sessionCaller(request),
	find: async (id, caller) => (await execute(OAuthRequestQuery, { id }, caller)).oauthRequest,
	approve: async ({ id, scopes }, caller) =>
		(await execute(ApproveOAuthRequestMutation, { id, scopes }, caller)).approveOAuthRequest,
	deny: async ({ id }, caller) =>
		(await execute(DenyOAuthRequestMutation, { id }, caller)).denyOAuthRequest,
});

export const loader = ({ request }: Route.LoaderArgs) => consent.loader(request);
export const action = ({ context, request }: Route.ActionArgs) =>
	consent.action(request, alxiaOf(context).language);
export const shouldRevalidate = consentShouldRevalidate;
export function headers({ loaderHeaders }: Route.HeadersArgs) {
	return loaderHeaders;
}
```

The `headers` export is needed: without it React Router copies only `Set-Cookie`
from the loader, so the document response would lack `Cache-Control: no-store`.

What each half does:

- **`loader(request)`** runs `viewer` first (a thrown redirect sends a guest to
  sign in and back, request id included), reads the request id from
  `?request_id=` (else `?request=`), asks `find`, and answers
  `{ pending, viewer, choices }` with `Cache-Control: no-store` and the headers `viewer`
  gave (a refreshed cookie). No id, a `null` answer, or an API refusal that
  `notFound` accepts (a 404 by default) answers `pending: null` with a 404
  status: render your expired state. Any other failure is thrown.
- **`action(request, language)`** takes the JSON `{ intent: 'approve' | 'deny',
  id, scopes?, bound? }` the page posts (`json.requireJsonPost` and `readJson` run
  first: another site is a 403, a bad body a 400), calls `approve` or `deny`,
  and answers a `ConsentAnswer`: `{ ok: true, intent, id, redirectTo }` with the
  callback address (only `http:` and `https:` are followed, any other is
  refused), or `{ ok: false, stepUp, expired, error }`. A session not confirmed
  lately (the API's `STEP_UP_REQUIRED`) is `stepUp: true` with no message; a
  request the API no longer knows is `expired: true`; any other refusal is the
  worded `error` with its HTTP status.
- The action does not call `viewer`: the session reaches the API through `caller`, and a refreshed cookie is set by the loader's answer only.
- **`consentShouldRevalidate`** keeps the loader from running after a decision:
  the decision spends the request, so a reload would answer "expired" while the
  browser is on its way to the callback.

Options that differ from the defaults: `notFound(error)` (which refusals mean
"unknown request", a 404 by default), `stepUpRequired` (the API's code,
`STEP_UP_REQUIRED` by default), `requireBinding`, `bindingHeader` and `origin` ([below](#bind-the-request-to-the-browser)), and `choices` and `requireBound`, below.

## Bind the request to the browser

`request_id` alone is not a proof that this browser opened the request: any
signed-in member who learns it could read or approve it. [`mcpRelay`](mcp.md#bind-a-consent-request-to-the-browser)
sets a cookie naming the request when `/oauth/authorize` redirects to your
consent page. `oauthConsent` reads it and does two things:

1. It hands your `caller` a second argument, the **binding**:
   `{ requestId, headers }`, where `headers` is `{ 'x-alxia-oauth-request': id }`
   (`CONSENT_REQUEST_HEADER`; `bindingHeader` renames it) or `{}` when the
   browser holds no cookie. Put them on your API call, so the server can check
   the request is this browser's (`ownsRequest` of the resolvers in `@softistx/janus-oauth/graphql`).
2. With `requireBinding: true`, a request id that is not the cookie's reads as
   not found without asking the API: the loader answers `pending: null` with a
   404 (the expired state), the action `{ ok: false, expired: true }`.

```ts
const consent = oauthConsent({
	// …
	requireBinding: true,
	caller: (request, binding) => ({
		token: cookies.token(request),
		headers: binding.headers,
	}),
});
```

Give `oauthConsent` the same `origin` as the relay (`origin: 'https://app.example'`):
its scheme picks the cookie's name, so the consent route finds the cookie the
relay wrote even when the request reaches the app as `http://` (a proxy that
ends TLS and sends no trusted `X-Forwarded-Proto`). Without it the name follows
the request's own scheme. `oauthConsent` throws a `TypeError` for a value that is not an http(s)
origin. `boundConsentRequest(request, origin?)` and
`consentBindingOf(request, header?, origin?)` take it too, unchecked.

`requireBinding` is off by default and `binding.headers` is `{}` without a
cookie: an app that does not bind yet is unchanged (an existing
`caller(request)` still works; the extra argument is ignored). Turn
`requireBinding` on once the relay sets the cookie, or the loader answers
"expired" to every request. Deploy order: the relay first, then
`requireBinding`; a request opened before that has no cookie and reads as
expired, the client starts again.

## Binding the grant to something the user picks

A client's grant often belongs to one of the viewer's workspaces. Give
`choices` and the loader offers them, beside a pending request; the page posts
the one chosen as `bound`, and `approve` passes it to your API.

```ts
// app/routes/oauth/consent.tsx
const consent = oauthConsent({
	json,
	errors,
	viewer: (request) => requireViewer(request),
	caller: (request) => sessionCaller(request),
	find: async (id, caller) => (await execute(OAuthRequestQuery, { id }, caller)).oauthRequest,
	// the workspaces the viewer may bind a grant to, loaded for a pending request only
	choices: async (caller, viewer) =>
		(await execute(WorkspacesQuery, { userId: viewer.id }, caller)).workspaces,
	requireBound: true,
	approve: async ({ id, scopes, bound }, caller) =>
		(await execute(ApproveOAuthRequestMutation, { id, scopes, bound }, caller)).approveOAuthRequest,
	deny: async ({ id }, caller) =>
		(await execute(DenyOAuthRequestMutation, { id }, caller)).denyOAuthRequest,
});
```

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `choices` | `(caller, viewer) => Promise<readonly Choice[]>` | none | What the picker offers; the loader answers it as `choices`, `[]` without a pending request or without this option |
| `requireBound` | `boolean` | `false` | An approval without a `bound` is a 400. A denial never needs one: what it carries is not read |

`bound` is `{ type, id }`, two non-empty strings (the `ConsentBound` type); a
`bound` of another shape is a 400 too. `oauthConsent` does not check that the
viewer may bind the grant there: your API does, when `approve` calls it.

On the page, `approve` takes the choice:

```tsx
import { useState } from 'react';
import { useConsent } from '@softistx/alxia-react-router/oauth/react';
import type { Route } from './+types/consent';

export default function Consent({ loaderData }: Route.ComponentProps) {
	const { pending: request, choices } = loaderData;
	const [workspace, setWorkspace] = useState(choices[0]?.id ?? '');
	if (!request) return <Expired />;
	const { approve, deny, pending, dialogProps } = useConsent(request.id, {
		request: stepUpRequestChannel,
		confirm: stepUpConfirmChannel,
	});
	return (
		<>
			<select value={workspace} onChange={(event) => setWorkspace(event.target.value)}>
				{choices.map((choice) => (
					<option key={choice.id} value={choice.id}>{choice.name}</option>
				))}
			</select>
			<button
				type="button"
				disabled={Boolean(pending) || workspace === ''}
				onClick={() => approve({ type: 'workspace', id: workspace })}
			>
				Allow
			</button>
			<button type="button" disabled={Boolean(pending)} onClick={deny}>Deny</button>
			<StepUpDialog {...dialogProps} />
		</>
	);
}
```

Call `approve` from an arrow function, as above. `onClick={approve}` hands it
the click event, which binds nothing: the hook sends no `bound`, and under
`requireBound` the action answers 400. The step-up's replay sends the same
`bound` again.

## The page's hook

```tsx
import { useConsent } from '@softistx/alxia-react-router/oauth/react';

export default function Consent({ loaderData }: Route.ComponentProps) {
	const { pending: request } = loaderData;
	if (!request) return <Expired />;
	const { approve, deny, pending, expired, error, dialogProps } = useConsent(request.id, {
		request: stepUpRequestChannel, // the step-up channels of useStepUpReplay
		confirm: stepUpConfirmChannel,
	});
	return (
		<>
			<Card request={request} pending={pending} error={error} onAllow={() => approve()} onDeny={deny} />
			<StepUpDialog {...dialogProps} />
		</>
	);
}
```

`useConsent(requestId, { request, confirm, go?, action? })` posts the decision
as JSON to the page's action (or `action`), and returns:

- `approve(bound?)` and `deny()`: `approve` takes the picker's `{ type, id }`
  ([above](#binding-the-grant-to-something-the-user-picks)). Both are ignored while a decision is in flight or the
  browser is leaving.
- `pending`: the decision in flight (`'approve'` or `'deny'`, `true` while a
  step-up is open before one was chosen), otherwise `false`. After a decision
  lands it stays set until the page is left, since the browser follows the
  callback.
- `expired`: the API no longer knows the request.
- `error`: any other refusal's message; cleared by the next decision.
- `dialogProps`: the step-up dialog's props. `request` and `confirm` are the
  two channels `useStepUpReplay` takes (see the
  [session guide](session.md#the-pages-hooks)); a refused decision opens the
  dialog and is posted again by itself once the session is confirmed. A
  decision carries no one-time code, so nothing is spent. Cancelling the dialog
  frees the card.

`go(url)` is a hard navigation by default (`window.location.assign`): the
callback is another site's, so a client-side navigation would not leave. Pass
your own to watch it in a test.

## Connected apps

The other half of an OAuth server is the account's list of apps it allowed.
`oauthGrants` takes your two GraphQL calls (the list and the revoking
mutation) and returns `list(ctx)` and `revoke(ctx, id)`. `ctx` is whatever your
functions need: a caller, or `{ caller, userId }` for an admin's view of another
account.

```ts
// app/routes/account/security.tsx
import { data } from 'react-router';
import { oauthGrants } from '@softistx/alxia-react-router/oauth';
import type { Route } from './+types/security';

const grants = oauthGrants({
	list: async (caller) => (await execute(ConnectedAppsQuery, {}, caller)).connectedApps,
	revoke: (caller, id) => execute(RevokeConnectedAppMutation, { id }, caller),
	// the scopes your app words itself; any other shows the API's label
	scopes: {
		'mcp:read': { key: 'read', access: 'read' },
		'mcp:write': { key: 'write', access: 'write' },
	},
});

export async function loader({ request }: Route.LoaderArgs) {
	const { viewer, headers } = await requireViewer(request);
	const apps = await grants.list(sessionCaller(request));
	return data({ viewer, apps }, { headers: { ...headers, 'Cache-Control': 'no-store' } });
}

// a refreshed cookie set by the loader must reach the browser
export const headers: Route.HeadersFunction = ({ loaderHeaders }) => loaderHeaders;

export async function action({ request }: Route.ActionArgs) {
	const form = await request.formData();
	const result = await grants.revoke(sessionCaller(request), String(form.get('id')));
	// 'revoked' and 'already-revoked' both reload the list;
	// 'step-up' opens the step-up dialog and the page posts again once confirmed
	return data(result, { status: result.status === 'step-up' ? 403 : 200 });
}
```

- **`list(ctx)`** calls your `list`, sorts the grants **newest first** by
  `createdAt` (the API answers them oldest first; your array is not changed) and
  maps each scope to `{ id, label, key?, access? }`. `id` and `label` are the
  API's; `key` and `access` come from your `scopes` table, the same table the
  consent card reads, so a scope reads the same on both screens. A scope
  missing from the table keeps the API's `label`.
  The type of `key` follows your table: write its keys as literals and a listed
  scope's `key` is `'read' | 'write' | undefined`, so
  `words[scope.key]` on a `Record<'read' | 'write', string>` needs no cast
  (`GrantScopeInfo<K>`, `GrantScope<K>` and `ListedGrant<G, K>` take the key
  type `K extends string`, `string` by default).
- **`revoke(ctx, id)`** answers `{ status: 'revoked', id }`;
  `{ status: 'already-revoked', id }` when the API no longer knows the grant
  (revoked elsewhere: what the user wanted is done, so it is no failure); or
  `{ status: 'step-up', id }` when the session is not confirmed lately. Any
  other failure is thrown.
- Options that differ from the defaults: `notFound(error)` (a 404 by default;
  pass `(error) => error.code === '<your API's code>'` when your API words it
  otherwise) and `stepUpRequired` (`STEP_UP_REQUIRED` by default), as for
  `oauthConsent`.
- `oauthGrants` does not check the viewer or the request: run your sign-in step
  first, as the example does, and your same-site check on the action.

## Recognising a refusal

The action throws React Router `data(body, { status })` values: a 400 for a bad
request, and whatever status your `viewer` callback throws (a 401). Test a caught
value with `isRouteRefusal`, and read the status with `routeRefusalStatus`
(both also exported from `@softistx/alxia-react-router/errors`):

```ts
import { routeRefusalStatus } from '@softistx/alxia-react-router/oauth';

export async function action({ request }: { request: Request }) {
	try {
		return await consent.action(request, 'en');
	} catch (value) {
		if (routeRefusalStatus(value) === 401) return { signedOut: true };
		throw value;
	}
}
```

## The pure helpers

- `requestIdOf(url: URL)`: the request an authorization link names, trimmed;
  `undefined` when empty or absent.
- `followableRedirect(value)`: the normalised address when it is `http:` or
  `https:` (a loopback callback is `http:`), else `undefined`. Use it for any
  redirect an API hands you.

## Testing

`oauthConsent` is plain functions over `Request`: call `loader` and `action`
with a `Request` and fake `find`, `approve` and `deny`. Post a body with
`content-type: application/json` and an `Origin` of the app. For the hook,
mount a memory router whose route `action` answers `ConsentAnswer`s, as the
package's own spec does.
