---
"@softistx/alxia-create": minor
---

`--auth clavix` for the `graphql` template: the API verifies Clavix's DPoP-bound access tokens (`resource.viewer`), refuses replayed proofs and missing scopes, serves account pictures when the machine variables are set, and its specs sign tokens against a local JWKS. The default output is unchanged.
