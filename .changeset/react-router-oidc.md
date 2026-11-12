---
'@alxia/react-router': minor
---

New subpath `@alxia/react-router/oidc`: a BFF as the relying party of an external OpenID Connect issuer. `oidcClient({ issuer, clientId, clientSecret?, redirectUri, secret, name, secure, … })` gives `signIn` (authorization code + PKCE S256, state and nonce in a short-lived `__Host-` challenge cookie), `callback` (state check, code exchange with `client_secret_basic`, id token validated against the issuer's JWKS: `iss`, `aud`, `exp`, `nonce`), `oidcUser` and `requireOidcUser` (a sealed `__Host-` token cookie, single-flight refresh before expiry, a redirect to sign-in with a safe `next`) and `logout` (RP-initiated, with `id_token_hint`). `jose` 6 is a new optional peer, for `/oidc`.
