---
'@softistx/alxia-clavix': minor
'@softistx/alxia-react-router': minor
---

One shared Clavix account-picture route, `GET /media/accounts/:accountId/picture?v=<pictureVersion>`, in two halves. `@softistx/alxia-clavix/picture` adds `clavixPictureHandler({ machine, issuer, authorize })` and `clavixPictureRoute`: the picture is read through the machine client, fetched from the issuer's origin only (no redirect elsewhere), capped in size, checked to be a raster image, and streamed with an `ETag`, a 304 and an immutable private cache; no picture is a 404 and an unreachable Clavix a 503. `@softistx/alxia-react-router/media` adds `accountPictureRelay({ upstream, hasSession, signedOut, signRequest })`, the BFF loader (same-site only, id and version checked first, signed upstream request, streamed answer), and `/media/client` adds `accountPictureUrl(accountId, pictureVersion)`.
