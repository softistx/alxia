# @softistx/alxia-clavix documentation

The [package README](../README.md) is the short version. This folder is the long one.

## Guide

| Page | Read it when |
| --- | --- |
| [Issuers and tenants](guide/issuers-and-tenants.md) | choosing `domain` or `issuers`, mapping a custom domain to a tenant, or reading why an issuer was refused |
| [The principal and scopes](guide/principal-and-scopes.md) | reading `user` in a route, guarding a route with `requireScope`, or reading the 401 and 403 |
| [Wiring an API to Clavix](guide/wiring-an-api.md) | moving an API to Clavix: `clavixEnv()`, `clavixResource({ viewerOf })`, the viewer middleware and its 401, 403 and 503 |
| [Readiness and warm-up](guide/readiness.md) | wiring `/ready`, choosing `warm` issuers, or sizing `maxIssuers` |
| [Receiving Clavix webhooks](guide/receiving-webhooks.md) | handling `user.deleted`, `user.disabled`, `user.enabled` and the profile events: the answers, the linked-identity rule, de-duplication and order |
| [Managing users with the machine client](guide/machine-users.md) | inviting, creating, importing, disabling or deleting users, or finding a user's `sub` by address |
| [Serving account pictures](guide/account-pictures.md) | showing a Clavix account's picture from the app's own origin: the API handler, the BFF relay and the avatar `src` |
| [Security notes](guide/security.md) | exposing the API to many tenants, wildcard DNS, DPoP, step-up |
| [Troubleshooting](troubleshooting.md) | something went wrong and you have the message |
| [Roadmap](roadmap.md) | wondering what is coming, and what is not planned |
