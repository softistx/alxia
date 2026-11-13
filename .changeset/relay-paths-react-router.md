---
'@alxia/react-router': minor
---

`@alxia/react-router/api-keys` lists a user's API keys, creates one behind a step-up (the secret is answered once, `no-store`) and revokes one. `oauthConsent` takes `choices` and `requireBound`, so a consent page can bind the grant to what the user picks: the loader answers `{ pending, viewer, choices }`, the action passes the posted `bound: { type, id }` to `approve`, and `useConsent`'s `approve(bound)` posts it. `mcpRelay` now reads its paths from `MCP_RELAY_PATHS` of `@alxia/core`, which `/mcp` imports at runtime.
