---
'@softistx/alxia-react-router': minor
---

Add `@softistx/alxia-react-router/clavix`: `clavixRoutes()` for a BFF signing in with Clavix, over `/oidc`. It gives the start, callback and sign-out routes (PAR, DPoP, a resource, `offline_access`), provider-only by default with a sign-in landing that stays after a sign-out, a refused sign-in or an expired session, env read at start-up with one `OidcEnvError`, refusal kinds with a support reference and English and French wording, a client that calls the API on its internal origin with the public `htu`, and the `/media` and `/live` relays. Exports `clavixRoutes`, `ClavixRoutesOptions`, `ClavixLanding`, `LandingOptions`, `ClavixNotice`, `ClavixRefusal`, `clavixMessages`, `clavixNoticeText`, `rewritingFetch`, `SessionExpired`, `isExpiredAnswer` and `appendSetCookies`, with the refusal, notice and wording helpers (`clavixRefusalOf`, `clavixNoticeOf`, `clavixToneOf`, `supportReference`, `CLAVIX_PARAMS`).
