---
'@softistx/alxia-react-router': minor
---

`clavixStepUpUrl` (and its `ClavixStepUpUrlOptions`) is also exported by
`/session/model`, which pulls in no other module, so a component can build a
step-up link in the browser without importing the server entry `/clavix`.
`/clavix` keeps exporting it.
