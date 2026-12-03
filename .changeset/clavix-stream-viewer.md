---
'@softistx/alxia-clavix': patch
---

`clavixResource().streamViewer` re-checks the token alone (signature, `iss`, `aud`, `exp`, scope, `viewerOf`) and no longer verifies the DPoP proof again. The HTTP `viewer` guard had already spent the proof's `jti`, so every long-lived stream (a GraphQL subscription over SSE or WebSocket) ended at once. The replay store is not consulted.

A key-bound token (`cnf.jkt`) is accepted only on the very `Request` object the `viewer` guard accepted (in alxia-graphql's `context` factory, `serverContext.request`; over WebSocket the factory's own `request` is a copy), with the token the guard accepted, so a route or socket the guard never saw (excluded by `carries`, declared before `.use(resource.viewer)`) answers `null` instead of taking a stolen token without proof. An unbound token is unaffected.
