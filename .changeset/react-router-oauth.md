---
'@alxia/react-router': minor
---

`@alxia/react-router/oauth` and `/oauth/react`: the consent screen of an OAuth server over the GraphQL of `@nxgt/janus-oauth/graphql`. `oauthConsent({ json, errors, viewer, caller, find, approve, deny })` returns a route's `loader` (the viewer and the pending request, `no-store`, a 404 for an unknown one, a guest sent to sign in by `viewer`) and `action` (the posted JSON decision, answering `{ ok: true, redirectTo }` with an http(s) callback only, or `stepUp` / `expired` / a worded `error`); `consentShouldRevalidate`, `requestIdOf` and `followableRedirect` come with it. `useConsent(requestId, { request, confirm, go? })` posts the decision, replays it after the shared step-up (`useStepUpReplay`), follows the callback with a hard navigation and holds `pending` until the page is left. The GraphQL calls are passed in as functions, so no client is imported. `/oauth` imports `react-router`; `/oauth/react` imports `react` and `react-router`. Additive.
