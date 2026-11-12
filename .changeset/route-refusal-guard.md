---
'@alxia/react-router': minor
---

Add `isRouteRefusal(value)` and `routeRefusalStatus(value)` to `/errors`, re-exported from `/oauth`, so an app recognises the refusals `oauthConsent` throws (a React Router `data(body, { status })` value or a `Response`) and reads their status without checking React Router's internals.
