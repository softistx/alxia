---
'@alxia/clavix': minor
---

feat(clavix): verify the access tokens Clavix issues in an alxia API: `clavix({ domain, issuers, audience, maxIssuers, warm })` allows an issuer by pattern or list and checks the token with its own keys on the RFC 9068 profile; `bearer()` gives a `ClavixPrincipal` as `user`, `requireScope()` answers a 403 `insufficient_scope`, `ready()` backs a readiness check, `tenantOf()` names a tenant ([#673](https://github.com/softistx/alxia/issues/673))
