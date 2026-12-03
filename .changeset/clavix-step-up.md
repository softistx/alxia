---
"@softistx/alxia-react-router": minor
---

`clavixRoutes({ stepUp: { acrValues, prompt? } })`: the start route forwards `acr_values` (and `prompt=login`) in the PAR request on `?step-up=1`, and the callback refuses an id token whose `acr` is not one of them (`acr-mismatch`). New `clavixStepUpUrl(next)` and `clavix.stepUpUrl(next)` build the start URL with a safe `next`; `oidcClient().signIn(request, { acrValues, prompt })` takes the same options. `safeNext` is now also exported from `/clavix`. Clavix issues `urn:clavix:acr:mfa` and `phr` (above mfa): list both. No option, no change.
