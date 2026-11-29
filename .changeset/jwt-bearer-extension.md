---
'@softistx/alxia-jwt': minor
---

Add `bearer({ extension })`, an extension point for another `Authorization` scheme, a `bound` step run once the token verified (it may refuse, or let the request on and add response headers) and its own `WWW-Authenticate` challenges; `Bearer`, `UnauthorizedBody` and `UnauthorizedProblem` take the extra reasons as a type parameter. Under `profile: 'rfc9068'`, a non-string `cnf.jkt` is now refused as `malformed` instead of passing as an unbound token. Behaviour change, with or without `extension`: an `Authorization` header that names `Bearer` (or an extension scheme) but carries no parsable token is now answered 401 `missing` instead of falling back to the cookie.
