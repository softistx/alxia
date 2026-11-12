---
'@alxia/jwt': minor
---

feat(jwt): `createJwt({ jwks | discovery, profile: 'rfc9068' })` accepts RFC 9068 JWT access tokens alone: header `typ` `at+jwt` or `application/at+jwt` in any case (else the new `VerifyResult` reason `type`), and `iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti` required (else `malformed`). `scope`, `roles`, `permissions`, `cnf` and `client_id` are typed on `JwtClaims`. Without `profile` nothing changes ([#672](https://github.com/softistx/alxia/issues/672))
