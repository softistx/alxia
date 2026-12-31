---
'@softistx/alxia-react-router': minor
---

An optional limit per visitor address on the sign-in routes: `signInRoute` and `callbackRoute` of `/oidc` take `limit` (a `SignInLimit`, checked before any call to the issuer), and `clavixRoutes` takes `signInLimit` for both. A refusal is an `OidcError` with the new code `rate-limited` and `retryAfterSeconds`; a refused callback keeps the challenge cookie and the code. Only a callback that matches a sign-in the browser started is counted, and a start another site makes without navigating there is an empty 403. `OidcClient.callback` takes an optional second argument, `OidcCallbackOptions` (`beforeExchange`), which a wrapper of the client must forward. The `log` of `clavixRoutes` may have an `info`, where a rate-limited refusal goes. Nothing changes without a limit. `OidcErrorCode` gains a member, so an exhaustive `Record<OidcErrorCode, …>` needs a `rate-limited` entry.
