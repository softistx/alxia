---
'@softistx/alxia-react-router': minor
'@softistx/alxia-create': patch
---

An issuer that cannot answer no longer ends the session. `OidcError.transient` is `true` for a network error, a timeout, 408, 429, a 5xx or an unreadable success; once the access token has ended, `requireOidcUser` and `sendOf` then throw that error and keep the cookie (answer 503), and `landing` shows the `down` notice. A refusal such as `invalid_grant` behaves as before. `refresh` takes `onFailure`, and `clavixRoutes` takes `refreshFlightMs`.
