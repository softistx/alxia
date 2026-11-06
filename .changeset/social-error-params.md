---
'@alxia/react-router': minor
---

`socialRoutes`: an `error` outcome of `complete` accepts optional `params` (for example `{ minutes: 5, retryAfter: 300 }` from a throttled callback). They are added to the landing redirect beside the error code (`/sign-in?error=<code>&minutes=5&retryAfter=300`, link flows included), so the page can word a wait. Additive: `{ kind: 'error', code }` is unchanged. Fixes #592.
