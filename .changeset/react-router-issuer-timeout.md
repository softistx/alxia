---
'@softistx/alxia-react-router': minor
---

`oidcClient` and `clavixRoutes` take `issuerTimeoutMs` (10000 by default): the most one call to the issuer may take (discovery, keys, token endpoint, pushed authorization request). Past it the call fails with a transient `OidcError` and the session is kept. The app's API calls have no deadline. Your own `fetch` now receives a `signal` on these calls, so a wrapper written as `init?.signal ?? AbortSignal.timeout(…)` should use this option instead.
