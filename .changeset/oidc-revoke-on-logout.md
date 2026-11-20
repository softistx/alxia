---
'@alxia/react-router': minor
---

`@alxia/react-router/oidc`: `oidcClient({ revokeOnLogout: true })` makes `logout` revoke the refresh token and the access token at the issuer's `revocation_endpoint` (RFC 7009), with the token endpoint's client authentication and DPoP proof. A stalled endpoint is aborted after `revokeTimeoutMs` (3000 ms by default). A failure never blocks the sign-out and goes to the new `onRevokeError` hook (`OidcError` code `revoke-failed`). Off by default. `oidcClient` throws a `TypeError` at construction when `revokeTimeoutMs` is not a positive finite number.
