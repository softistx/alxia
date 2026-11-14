---
'@alxia/react-router': minor
---

Bind a pending consent request to the browser that opened it. `mcpRelay` sets an httpOnly, `SameSite=Lax` cookie naming the request when `/oauth/authorize` redirects to the app's own origin and consent path (`consent: { path?, origin? }`, `consent: false` to turn it off; never for a foreign-origin `Location`). `oauthConsent` reads it, passes `caller(request, binding)` a `ConsentBinding` (`{ requestId, headers }`), and with `requireBinding: true` answers the expired state to a request this browser did not open. `CONSENT_*` names and the binding helpers are exported from `/oauth`, the four names from `/mcp`; `bindingHeader` renames the header. `caller` now takes `(request, binding)`: an existing one-argument `caller` still works. Over HTTPS only the `__Host-` cookie is read. Fixes #774.
