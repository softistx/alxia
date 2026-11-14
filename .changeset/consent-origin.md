---
'@alxia/react-router': minor
---

`oauthConsent` takes `origin`, the app's public origin that `mcpRelay({ consent: { origin } })` already takes: its scheme picks the binding cookie's name (`__Host-alxia_oauth_request` over HTTPS), as it does for the relay that wrote it. Without it the name still follows the request's scheme, which is `http:` behind a proxy that ends TLS without a trusted `X-Forwarded-Proto`, so `requireBinding` answered the expired state to every request. `boundConsentRequest(request, origin?)` and `consentBindingOf(request, header?, origin?)` take it too. `oauthConsent` throws a `TypeError` for an `origin` that is not an http(s) origin.
