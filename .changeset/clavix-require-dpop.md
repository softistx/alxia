---
'@softistx/alxia-clavix': minor
---

`clavixResource({ requireDpop: true })` accepts DPoP-bound access tokens only: a token with no `cnf.jkt` is a 401 `dpop_binding_required` (a new `DpopReason`) with a `WWW-Authenticate: DPoP` challenge, before `viewerOf`, and `streamViewer` answers `null` for it. Refused `Bearer` tokens are then challenged with `DPoP`. A request without `Authorization` stays anonymous. Off by default: nothing changes without it.
