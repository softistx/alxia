---
'@alxia/react-router': minor
---

`socialRoutes()` can link a provider to a signed-in account. A new optional `linkStart(provider, { request, context, returnTo })` and a `link` loader (`/auth/:provider/link`) start a link flow that records its kind in the flow cookie (`r2.l.<path>.<flow>`; cookies from `start` still read as sign-ins). The one callback serves both flows and `complete` now receives `kind: 'signIn' | 'link'`. A new `{ kind: 'linked', returnTo? }` outcome opens no session and lands on the outcome's `returnTo`, else the kept one when not `/`, else `paths.linked`, with `?social=linked` (`socialParam`); a link `error` follows the same rule with `?error=<code>`, not `/sign-in`. A caller with no session is refused by the app's own `linkStart`.
