---
"@softistx/alxia-react-router": minor
---

`/oidc` takes less glue: `oidcFromEnv()` reads the issuer, client, secrets (from `_FILE` variables too), redirect URI and cookie name and post-logout address from `OIDC_*` variables (a `_FILE` must be readable by its owner only; `secure` stays an `oidcClient` option) and lists every start-up problem in one `OidcEnvError`; `signInRoute`, `callbackRoute` and `signOutRoute` are the three route modules (sign-out is RP-initiated through `end_session_endpoint` when discovery announces it, else it ends the local session only); `dpopFetch(oidc, user)` calls an API with `Authorization: DPoP` (or `Bearer`) and a fresh proof (`htm`, `htu`, `ath`, `jti`), retries once on `use_dpop_nonce`, and refreshes an ended token from the last user it got; so does the new `oidc.refresh(user)`, which starts from the user's own tokens and not the request's cookie, so an issuer that rotates refresh tokens never sees a spent one. `OidcUser` gains `fetch`.
