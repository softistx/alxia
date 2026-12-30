---
'@softistx/alxia-react-router': patch
---

Fix: `clavix.relay.fetch` keeps the API's `DPoP-Nonce` for the next call, and signs again once on a nonce answer for a call with a body too, when its `Content-Length` declares at most 1 MiB. A larger or unsized upload is not held in memory.
