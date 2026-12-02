---
'@softistx/alxia-clavix': minor
'@softistx/alxia-graphql': minor
---

`@softistx/alxia-clavix` verifies Clavix access tokens at graphql-ws `connection_init`: `auth.socket()` returns a graxia plugin (and `authenticate`) that accepts Bearer and DPoP-bound tokens with the HTTP verifier and replay store, closes a refused connection with 4401 and an expired or app-closed one with 4403, and offers an `onAuthenticated({ principal, close })` hook to close the socket of a disabled user. `dpop.base` (origin plus a path prefix) replaces `dpop.origin` behind a proxy that strips a prefix (#993). `@softistx/alxia-graphql` adds a `socket` handle (`close(code?, reason?)`) to the operation context and to the plugins' server context.
