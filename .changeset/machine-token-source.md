---
'@softistx/alxia-clavix': minor
---

`@softistx/alxia-clavix/machine` exports `tokenSource` (and its `Token`, `TokenSource` and `TokenSourceOptions` types): the cached, single-flight `client_credentials` token for any audience and scope, with the secret given or read from a file. With `dpop: true` the `/token` request carries a DPoP proof, the bound token is sent as `DPoP` with a proof per request through the new `send(url, init)`, and a `use_dpop_nonce` challenge is answered once, so a target API can require DPoP from machine callers.
