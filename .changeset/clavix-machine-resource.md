---
"@softistx/alxia-clavix": minor
---

`clavixResource` accepts machine tokens: `scope` takes a string or a list (any-of: the token must carry at least one, the 403 challenge names them all), and `ClavixPrincipal` has `kind: 'user' | 'machine'`, `'machine'` when `sub` equals `client_id` as Clavix sets it on a `client_credentials` token. A DPoP-bound machine token is verified like a user's; the guide documents it.
