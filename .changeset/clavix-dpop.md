---
'@softistx/alxia-clavix': minor
---

Verify the DPoP proof of DPoP-bound access tokens (RFC 9449). `clavix({ dpop: { origin, replay, nonce? } })` accepts the `DPoP` scheme and checks per call the proof's `typ`, ES256 or EdDSA signature, `htm`, `htu` (the configured public origin, proxy-safe), fresh `iat`, single-use `jti` (`DpopReplayStore`; `memoryDpopReplayStore` for tests and one instance), `ath` and key thumbprint equal to `cnf.jkt`, with an optional `DPoP-Nonce` challenge (`hmacDpopNonce`) and `WWW-Authenticate: DPoP` answers. Behaviour change: a token with `cnf.jkt` sent as `Bearer` is now refused (401 `dpop_required`); without `dpop`, the `DPoP` scheme is refused too. No new dependency (WebCrypto).
