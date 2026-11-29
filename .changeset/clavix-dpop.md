---
'@softistx/alxia-clavix': minor
---

Verify the DPoP proof of DPoP-bound access tokens (RFC 9449). `clavix({ dpop: { origin, replay, nonce?, algorithms? } })` accepts the `DPoP` scheme and checks per call the proof's `typ`, ES256 or EdDSA signature, `htm`, `htu` (the configured public origin, proxy-safe), fresh `iat`, single-use `jti` (a shared `DpopReplayStore` such as `redisDpopReplayStore` in production; `memoryDpopReplayStore` for tests and one instance, capped by `maxEntries`, 10 000 by default), `ath` and key thumbprint equal to `cnf.jkt`. An optional `DPoP-Nonce` (`hmacDpopNonce`) is challenged with `use_dpop_nonce` and renewed on success near its rotation. Answers carry `WWW-Authenticate: DPoP` challenges with `algs`, and the 401 reasons are `dpop_required`, `dpop_unbound`, `dpop_nonce`, `dpop_unsupported` and `dpop_proof_*`.

Behaviour change (migration): an access token with `cnf.jkt` sent as `Bearer` or by cookie is now refused (401 `dpop_required`), and without `dpop` the `DPoP` scheme is refused too (401 `dpop_unsupported`). A deployment that issues DPoP-bound tokens must configure `dpop` before upgrading. It builds on the new `bearer({ extension })` of `@softistx/alxia-jwt`. No new dependency (WebCrypto).
