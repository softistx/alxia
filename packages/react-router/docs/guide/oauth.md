# The consent screen of an OAuth server

An app that is the OAuth server of other apps (`@nxgt/janus-oauth`) asks its
viewer, on one screen, whether a client may act for them. The API serves the
three calls (`oauthRequest`, `approveOAuthRequest`, `denyOAuthRequest` of
`@nxgt/janus-oauth/graphql`); the decision logic around them is the same in
every app, so `@alxia/react-router` holds it. The screen itself (the card, the
words, the scopes' labels) stays yours.

Two subpaths, so a page never loads the server side:

| subpath | holds | imports |
| --- | --- | --- |
| `@alxia/react-router/oauth` | `oauthConsent`, `consentShouldRevalidate`, `requestIdOf`, `followableRedirect`, the `ConsentAnswer` type | `react-router` (its only package) |
| `@alxia/react-router/oauth/react` | `useConsent` | `react`, `react-router` |

## The route's server side

`oauthConsent` takes your GraphQL calls and returns the route's `loader` and
`action`. It does not import a GraphQL client: you pass the three operations
as functions, typed by your own generated documents.

```ts
// app/routes/oauth/consent.tsx
import { alxiaOf } from '@alxia/react-router';
import { consentShouldRevalidate, oauthConsent } from '@alxia/react-router/oauth';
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
  `{ pending, viewer }` with `Cache-Control: no-store` and the headers `viewer`
  gave (a refreshed cookie). No id, a `null` answer, or an API refusal that
  `notFound` accepts (a 404 by default) answers `pending: null` with a 404
  status: render your expired state. Any other failure is thrown.
- **`action(request, language)`** takes the JSON `{ intent: 'approve' | 'deny',
  id, scopes? }` the page posts (`json.requireJsonPost` and `readJson` run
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
"unknown request", a 404 by default) and `stepUpRequired` (the API's code,
`STEP_UP_REQUIRED` by default).

## The page's hook

```tsx
import { useConsent } from '@alxia/react-router/oauth/react';

export default function Consent({ loaderData }: Route.ComponentProps) {
	const { pending: request } = loaderData;
	if (!request) return <Expired />;
	const { approve, deny, pending, expired, error, dialogProps } = useConsent(request.id, {
		request: stepUpRequestChannel, // the step-up channels of useStepUpReplay
		confirm: stepUpConfirmChannel,
	});
	return (
		<>
			<Card request={request} pending={pending} error={error} onAllow={approve} onDeny={deny} />
			<StepUpDialog {...dialogProps} />
		</>
	);
}
```

`useConsent(requestId, { request, confirm, go?, action? })` posts the decision
as JSON to the page's action (or `action`), and returns:

- `approve()` and `deny()`: ignored while a decision is in flight or the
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
