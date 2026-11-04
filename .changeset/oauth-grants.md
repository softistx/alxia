---
'@alxia/react-router': minor
---

Add `oauthGrants` to `@alxia/react-router/oauth`: the server side of an account's connected apps. `list(ctx)` answers the grants newest first with their scopes mapped through the app's table, and `revoke(ctx, id)` answers `revoked`, `already-revoked` or `step-up`. Fixes #548.
