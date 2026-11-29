---
"@softistx/alxia-react-router": minor
---

`/oidc` takes less glue: `oidcFromEnv()` reads the issuer, client, secrets (from `_FILE` variables too), redirect URI and cookie settings from `OIDC_*` variables and lists every start-up problem in one `OidcEnvError`; `signInRoute`, `callbackRoute` and `signOutRoute` are the three route modules (sign-out is RP-initiated through `end_session_endpoint` when discovery announces it, else it ends the local session only); `dpopFetch(user)` calls an API with `Authorization: DPoP` and a fresh proof (`htm`, `htu`, `ath`, `jti`), retries once on `use_dpop_nonce`, and refreshes an ended token when given a function.
