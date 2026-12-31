---
'@softistx/alxia-react-router': minor
---

An optional limit per session on the calls made to the issuer outside sign-in: `oidcClient` and `clavixRoutes` take `sessionLimit` (a `SessionLimit`, whose `check({ session, call })` answers like a `SignInLimit`), `call` being `'refresh'` or `'sign-out'` and `session` a SHA-256 of the issuer, the subject and the id token's `sid`. A refused refresh is a transient `rate-limited` `OidcError` with `retryAfterSeconds` that keeps the session. A refused sign-out still clears the cookie and goes to the end-session endpoint, skips the revocation and tells `onRevokeError`; `clavixRoutes`' own logs it with `log.info`. A `check` that throws is a transient `refresh-failed` on a refresh, and does not stop a revocation. Nothing changes without the option.
