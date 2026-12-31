---
'@softistx/alxia-react-router': minor
---

An optional limit per visitor address on the sign-in routes: `signInRoute` and `callbackRoute` of `/oidc` take `limit` (a `SignInLimit`, checked before any call to the issuer), and `clavixRoutes` takes `signInLimit` for both. A refusal is an `OidcError` with the new code `rate-limited` and `retryAfterSeconds`; a refused callback keeps the challenge cookie and the code. Nothing changes without a limit. `OidcErrorCode` gains a member, so an exhaustive `Record<OidcErrorCode, …>` needs a `rate-limited` entry.
