---
'@softistx/alxia-react-router': minor
'@softistx/alxia-create': patch
---

An issuer that cannot answer no longer ends the session. `OidcError.transient` is `true` for a network error, an aborted call, 408, 429, a 5xx, a 404 that is not an OAuth error or an unreadable success. Once the access token has ended, `requireOidcUser`, `sendOf`, `viewer`, `relay.tokenOf` and `relay.liveTokenOf` then throw that error and keep the cookie, the media, account picture and subscription relays answer 503, and `landing` shows the `down` notice. `proxyMediaRead` now answers 503 in an outage, public images included. A refresh reads the keys before it spends the refresh token; if they must be fetched again after a rotation and cannot be, the session ends. A refusal such as `invalid_grant` behaves as before. `refresh` takes `onFailure`, and `clavixRoutes` takes `refreshFlightMs`. The `clavix-bff` and `product-ui` templates answer 503 in an outage.

To adapt: where `requireOidcUser`, `sendOf`, `viewer`, `relay.tokenOf` or `relay.liveTokenOf` is called, answer 503 on an outage (`oidcUser` and `userOf` answer `null`):

```ts
import { OidcError } from '@softistx/alxia-react-router/oidc';
import { data } from 'react-router';

try {
	return await clavix.viewer(request, viewerOf);
} catch (error) {
	if (error instanceof OidcError && error.transient) throw data(null, { status: 503 });
	throw error;
}
```
