---
'@alxia/jwt': minor
---

Add the RFC 9470 step-up challenge: `requireAuthentication(ctx, claims, { acr, maxAge, acrOrder })` and the `bearer({ authentication })` option answer `401` with `WWW-Authenticate: Bearer error="insufficient_user_authentication", acr_values, max_age`, and `checkAuthentication` is the same test as a boolean. `acr`, `amr` and `auth_time` are typed on `JwtClaims`. Fixes #828.
