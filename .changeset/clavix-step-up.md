---
"@softistx/alxia-react-router": minor
---

`clavixRoutes({ stepUp: { acrValues, prompt? } })`: the start route forwards `acr_values` (and `prompt=login`) in the PAR request on `?step-up=1`, and the callback refuses an id token whose `acr` is not one of them (`acr-mismatch`) or whose `sub` is not the live session's (`subject-mismatch`). A refused step-up keeps the live session: the refusal goes to the sign-in page with the step-up's `next`, and `landing` shows its notice instead of redirecting a live session away. Clavix answers with the weakest requested value the session meets: `['urn:clavix:acr:mfa']` alone accepts passkey users, `['phr']` alone requires a passkey, both is harmless.

New exports: `clavixStepUpUrl`, `ClavixStepUpUrlOptions`, `CLAVIX_STEP_UP_PARAMS`, `ClavixStepUp`, and `safeNext` and `HOME` from `/clavix`. `ClavixRoutes` gained `stepUpUrl`, `OidcErrorCode` gained `acr-mismatch` and `subject-mismatch` (a `switch` over it must handle them), `OidcError` gained `next`, and `oidcClient().signIn(request, options?)` takes `OidcSignInOptions` (`acrValues`, `prompt`). No option, no change.
