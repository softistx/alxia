# @softistx/alxia-react-router

> Released as `@alxia/react-router` up to 0.82.2; `@softistx/alxia-react-router` from 0.83.0.

## 0.106.0

### Minor Changes

- [#1250](https://github.com/softistx/alxia/pull/1250) [`ea8fa12`](https://github.com/softistx/alxia/commit/ea8fa122170f16d7a5ee2c81a218cc3671af8b7c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An optional limit, per copy of a session, on the calls made to the issuer outside sign-in: `oidcClient` and `clavixRoutes` take `sessionLimit` (a `SessionLimit`, whose `check({ key, call })` answers like a `SignInLimit`), `call` being `'refresh'` or `'sign-out'` and `key` a SHA-256 of the issuer, the client id and the token presented (the refresh token, or at a sign-out without one the access token), so a rotation gives a new key and an old copy of a cookie never spends the live session's budget. A refused refresh is a transient `rate-limited` `OidcError` with `retryAfterSeconds` that keeps the session. A refused sign-out still clears the cookie and goes to the end-session endpoint, skips the revocation and tells `onRevokeError`; `clavixRoutes`' own logs it with `log.info`. A `check` that throws, or does not answer in time, is a transient `refresh-failed` on a refresh, and does not stop a revocation. A refresh waits `issuerTimeoutMs` for it; a sign-out takes its wait out of `revokeTimeoutMs`, half of it at most. With the option, the client also remembers, in its process and for `sessionSeconds`, the refresh tokens the issuer answered `invalid_grant` for and the revocations that fully succeeded (10,000 of each), and calls the issuer for neither again. Nothing changes without the option.

- [#1249](https://github.com/softistx/alxia/pull/1249) [`c54440e`](https://github.com/softistx/alxia/commit/c54440e343ccbee6ac58395fbd0bb8d3f2eded71) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An optional limit per visitor address on the sign-in routes: `signInRoute` and `callbackRoute` of `/oidc` take `limit` (a `SignInLimit`, checked before any call to the issuer), and `clavixRoutes` takes `signInLimit` for both. A refusal is an `OidcError` with the new code `rate-limited` and `retryAfterSeconds`; a refused callback keeps the challenge cookie and the code. Only a callback that matches a sign-in the browser started is counted, and a start another site makes without navigating there is an empty 403. `OidcClient.callback` takes an optional second argument, `OidcCallbackOptions` (`beforeExchange`), which a wrapper of the client must forward. The `log` of `clavixRoutes` may have an `info`, where a rate-limited refusal goes. Nothing changes without a limit. `OidcErrorCode` gains a member, so an exhaustive `Record<OidcErrorCode, …>` needs a `rate-limited` entry.

### Patch Changes

- [#1242](https://github.com/softistx/alxia/pull/1242) [`c0c43b4`](https://github.com/softistx/alxia/commit/c0c43b4f64d963707e6d8771d91616b9f658ceb4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs pin the `oven/bun` images to 1.5.0.

- [#1244](https://github.com/softistx/alxia/pull/1244) [`78ef3cd`](https://github.com/softistx/alxia/commit/78ef3cd4822242233eabf041c7bf45d89c58418b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavix.middleware` (`/clavix`) fits React Router's `Route.MiddlewareFunction[]` without a cast: it is now typed as answering what `next` answers, instead of `Promise<unknown>`. The behaviour is unchanged. A stub typed as `ClavixRoutes['middleware']` keeps compiling when it answers `next()`; one that answers a value of its own without it no longer does.

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1
  - @softistx/alxia-proxy@0.5.4

## 0.105.0

### Minor Changes

- [#1236](https://github.com/softistx/alxia/pull/1236) [`b69c53d`](https://github.com/softistx/alxia/commit/b69c53d0ccf8d3f95f7a52dc30fcd4a5f5199189) Thanks [@SteveGT96](https://github.com/SteveGT96)! - - `signInStep`'s `refused` may answer `{ message, fields }`: typed fields of
    your own (the tries left, a wait) join the stayed answer beside `formError`. They cannot name a key of
    `extra`, nor `formError`, `throttled` or `retryAfter`.
  - `apiErrors.refusalResponse(error, rows, { language, fallbackStatus })` answers
    a resource route's coded refusal: the row's code, `down` or `failed`.
  - `useFetcherPromise` takes `settleOn: 'answer'`, which settles on the action's
    answer before the loaders revalidate, so a row's own delete is heard.

## 0.104.0

### Minor Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixRoutes` gives a root `middleware` that puts the cookies of a session refresh on every response, so a route no longer has to call `withRefreshedCookies`. A route that forgot it dropped the rotated refresh token, the spent one was presented again and the provider revoked the grant, which signed the user out after about one access-token lifetime. Mount it once, `export const middleware = [clavix.middleware];` in the root route. It covers thrown redirects and responses, resource routes and `.data` requests, adds nothing when a route already set the session cookie (by hand, or to end the session), and starts no refresh of its own. A response it adds the cookie to answers `Cache-Control: private, no-store` unless it was already `private` or `no-store`, so a shared cache never stores the cookie. A refresh that first happens after a streamed response has started cannot be added: read the session in an awaited loader such as the root's `viewer`.
  
  The account picture relay now accepts a `?v=` of up to 13 digits (a date in milliseconds); it was limited to 10 and answered a silent 404. Anything else is still refused. Build the address with `accountPictureUrl`.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `createServer({ ip })`: `alxia({ ip })`'s option, such as `forwardedIp({ trusted: 2 })` from `@softistx/alxia`. `ctx.ip` is read from the forwarded headers while React Router's `request.url` stays the connection's own URL, so a client-written `X-Forwarded-Host` or `X-Forwarded-Proto` never reaches a loader. `proxy: trustProxy(...)` stays for apps that want the forwarded scheme and host. Give `ip` or `proxy`, not both: `createServer` throws.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `oidcClient` and `clavixRoutes` take `issuerTimeoutMs` (10000 by default): the most one call to the issuer may take (discovery, keys, token endpoint, pushed authorization request). Past it the call fails with a transient `OidcError` and the session is kept. The app's API calls have no deadline. Your own `fetch` now receives a `signal` on these calls, so a wrapper written as `init?.signal ?? AbortSignal.timeout(…)` should use this option instead.

### Patch Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix: two tabs signing in at once no longer break each other. Each sign-in has its own `__Host-<name>_flow_<hash>` cookie (three at most), and a callback with an unknown `state` clears none of them. `names.challenge` is now the prefix of these names; a sign-in begun before the upgrade still completes.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The signed-out notice's link is now « Leave Clavix » / « Quitter Clavix », which fits on one line on a phone.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix: `clavix.relay.fetch` keeps the API's `DPoP-Nonce` for the next call, and signs again once on a nonce answer for a call with a body too, when its `Content-Length` declares at most 1 MiB. A larger or unsized upload is not held in memory.

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix: requests sharing one failed discovery, key fetch or refresh no longer share its `OidcError`. Each request throws its own, with its own `headers` and `next`, so one visitor's cookie or return path can no longer reach another's answer.
- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0
  - @softistx/alxia-proxy@0.5.3

## 0.103.3

### Patch Changes

- [#1218](https://github.com/softistx/alxia/pull/1218) [`5163c9b`](https://github.com/softistx/alxia/commit/5163c9b6c3c376769f488d0979842e6d83684e9b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `requireOidcUser` (`/oidc`): the sign-in redirect's `next` names the page. On a client navigation it named React Router's data request (`/reports.data?tab=all&_routes=…`), where the visitor then landed after signing in. It is now built with `nextOf`, as the `/session` sign-in redirect is, so a path starting with `//` comes back as a path of this site (`//host/x` as `/host/x`) instead of `/`.

## 0.103.2

### Patch Changes

- [#1206](https://github.com/softistx/alxia/pull/1206) [`23417e4`](https://github.com/softistx/alxia/commit/23417e409c32dda1fdc62775973d5d482dc2c59c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `apiCallFailure` says where a refusal without a code comes from: its log line
  also names the first error's path (list positions as `[]`), and the message
  when it is GraphQL's own schema wording, such as `Cannot return null for
  non-nullable field Person.scale.`. No other message is logged, since it can
  quote user input. A refusal with a code keeps its line, and what is returned
  does not change. `ApiErrorEntryLike` gains the optional `path`.

## 0.103.1

### Patch Changes

- [#1199](https://github.com/softistx/alxia/pull/1199) [`dda2532`](https://github.com/softistx/alxia/commit/dda2532975a2dda3bf6f3842820cbd3bd71d1604) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `submitForm` and `formRefusal` say a sentence once: a field issue that maps to no form field and is worded as the refusal itself, or as another such issue, is no longer appended a second time.

## 0.103.0

### Minor Changes

- [#1196](https://github.com/softistx/alxia/pull/1196) [`2227dbe`](https://github.com/softistx/alxia/commit/2227dbe6fe8e80d11529fd4618f5800fdf7dbb47) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `/media`: `MediaProxyOptions` has `anonymous`. With `anonymous: true`,
  `proxyMediaWrite` relays a `PUT` or `DELETE` whose `getToken` gives no token,
  with no Bearer, for a write the API authorizes by something else, such as a
  grant in a header copied by `headers`. The same-site check, `requireHeaders`,
  `kinds`, `maxBytes` and `timeout` apply as before. Off by default: such a write
  is still a 401.

## 0.102.0

### Minor Changes

- [#1192](https://github.com/softistx/alxia/pull/1192) [`e793332`](https://github.com/softistx/alxia/commit/e793332eecc26e32710fccea7321fe2e1da56464) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `usePushSubscription()` exposes `applicationServerKey`, the VAPID key the browser's current subscription was made with (base64url, `null` when there is none or the browser does not expose it), and `/pwa/react` exports `compareVapidKeys()` (`'same' | 'other' | 'unknown'`), so a page can tell on mount that the server's key changed. `status` and `subscribe()` are unchanged.

### Patch Changes

- [#1193](https://github.com/softistx/alxia/pull/1193) [`7a9e419`](https://github.com/softistx/alxia/commit/7a9e4194bafeda712c64e07c5a54cd799b421443) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `isPrefetch` reads the legacy `Purpose: prefetch` header only on a `.data` request; `Sec-Purpose: prefetch` counts on every request, as before. Safari sends `Purpose: prefetch` on a document it preloads and then shows: with an ended access token, `requireOidcUser` answered it `503` with no body instead of refreshing, and the sign-in route refused it instead of starting the sign-in ([#1191](https://github.com/softistx/alxia/issues/1191)).

## 0.101.0

### Minor Changes

- [`06bd070`](https://github.com/softistx/alxia/commit/06bd07089fe6ea15b4e1e8935e91638c5a57fb37) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Faster navigation: `RouterLink` prefetches on intent by default
  (`prefetch="none"` opts out), and `createServer()` lets the browser reuse that
  data for the click instead of running the loaders twice. The answer to a
  prefetch is sent `private, max-age=5` with `Vary: Cookie, Referer`, and any
  write the browser sends ends it; `prefetchCache: false` turns it off. A page
  whose `Referrer-Policy` is `no-referrer` reuses nothing. New `prefetchCache()`
  and `isPrefetch()`.
  
  To check when you upgrade:
  
  - give `prefetch="none"` to a link whose `GET` does something, and check
    `isPrefetch(request)` in its loader;
  - a route whose `headers` sets its own `Cache-Control` is still prefetched, but
    its click asks the server again: drop a `no-store` your server already adds,
    or give its links `prefetch="none"`;
  - `oidcClient` no longer refreshes a session on a prefetch, and the sign-in
    routes of `oidcRoutes` and `clavixRoutes` answer a prefetch `503`;
  - a `POST`, `PUT`, `PATCH` or `DELETE` from a browser is answered with a
    `__alxia_data` cookie.

## 0.100.0

### Minor Changes

- [#1167](https://github.com/softistx/alxia/pull/1167) [`86bc54d`](https://github.com/softistx/alxia/commit/86bc54d86eeb3eeae2d26583e2ce31821506523b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An issuer that cannot answer no longer ends the session. `OidcError.transient` is `true` for a network error, an aborted call, 408, 429, a 5xx, a 404 that is not an OAuth error or an unreadable success. Once the access token has ended, `requireOidcUser`, `sendOf`, `viewer`, `relay.tokenOf` and `relay.liveTokenOf` then throw that error and keep the cookie, the media, account picture and subscription relays answer 503, and `landing` shows the `down` notice. `proxyMediaRead` now answers 503 in an outage, public images included. A refresh reads the keys before it spends the refresh token, and a `jwks_uri` that answers 200 with no key set counts as an outage. If the issuer rotated the refresh token and the new tokens cannot be kept (the id token does not verify, or the cookie is too large), the session ends. A refusal such as `invalid_grant` behaves as before. `refresh` takes `onFailure`, and `clavixRoutes` takes `refreshFlightMs`. The `clavix-bff` and `product-ui` templates answer 503 in an outage.
  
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

## 0.99.0

### Minor Changes

- [#1181](https://github.com/softistx/alxia/pull/1181) [`217f3b4`](https://github.com/softistx/alxia/commit/217f3b481525bef6a8a3325779b10ef9e17d9d24) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ManagedIdentityCard` (`/clavix/react`) says more about an account that lives in
  Clavix. `emailVerified={false}` shows a warning badge beside the e-mail, on its
  own line when there is no room. `rows={['password', 'deletion']}` adds read-only
  rows saying each is managed in Clavix. `ClavixAccountMessages` gains
  `emailUnverified`, `password`, `deletion` and `managedInClavix`, in English and
  French; they are optional, with the English words as the fallback. Nothing
  changes when the new props are left out.

## 0.98.0

### Minor Changes

- [#1176](https://github.com/softistx/alxia/pull/1176) [`47cfe27`](https://github.com/softistx/alxia/commit/47cfe2709c37cfd88b752711895aff5676372894) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixStepUpUrl` (and its `ClavixStepUpUrlOptions`) is also exported by
  `/session/model`, which pulls in no other module, so a component can build a
  step-up link in the browser without importing the server entry `/clavix`.
  `/clavix` keeps exporting it.

### Patch Changes

- [#1178](https://github.com/softistx/alxia/pull/1178) [`8aae4ab`](https://github.com/softistx/alxia/commit/8aae4ab1286c6fb85c3549a6f0a16929cfffcbea) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ClavixNoticeAlert` says why a sign-in was refused first, then the support
  reference to quote; they were the other way round. Its « also sign out of
  Clavix » link has an icon.

- [#1177](https://github.com/softistx/alxia/pull/1177) [`1a562b2`](https://github.com/softistx/alxia/commit/1a562b2cc85bf537f8d19b0d52c9dbc0b2e6aa87) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Under `react-router dev`, `alxia()` now inlines `/clavix/react` as it does
  `/entry` and `/document`. In an app that inlines `@softistx/material`
  (`ssr.noExternal`), the external `/clavix/react` imported a second copy of it,
  whose contexts the app's providers did not fill: `ClavixNoticeAlert` and
  `ManagedIdentityCard` rendered with material's defaults on the server, and
  React reported a hydration mismatch. An `ssr.noExternal` entry for
  `@softistx/alxia-react-router` added to work around it can be removed.

## 0.97.1

### Patch Changes

- [#1174](https://github.com/softistx/alxia/pull/1174) [`38e7d33`](https://github.com/softistx/alxia/commit/38e7d336bbaba9c91b63ba30548e657bb9dde2c7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ManagedIdentityCard` puts the avatar above the name and e-mail in a narrow card, so the e-mail no longer breaks mid-word on a phone. It sits beside them once the card is 24rem wide (a container query).

## 0.97.0

### Minor Changes

- [#1165](https://github.com/softistx/alxia/pull/1165) [`0657452`](https://github.com/softistx/alxia/commit/06574525423a3ed81d0f14fa15c7dfdd0549121b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/material` 5 as a peer, beside 3.357 and 4. Material 5 only removes `StatStrip`, which alxia never used, so nothing has to change in an app.

## 0.96.3

### Patch Changes

- [#1155](https://github.com/softistx/alxia/pull/1155) [`7c7d79d`](https://github.com/softistx/alxia/commit/7c7d79d973ff5564f5b8fd5d0e11951c6fc46a86) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixRoutes()`: the sign-out keeps the `next` a page posts
  (`useSignOut({ next })`). It is carried over the provider's end-session hop in
  the signed-out cookie, and `landing` puts it on the sign-in page, so signing in
  again returns to that page. Only a path of this site is kept.

## 0.96.2

### Patch Changes

- [#1144](https://github.com/softistx/alxia/pull/1144) [`ae418e5`](https://github.com/softistx/alxia/commit/ae418e58020cf13769f2025316f966a5b0896d34) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer ranges widen to the newest releases: `@softistx/janus-webhooks` 0.19 (clavix), `@softistx/image` 0.7 (media) and `@softistx/material` 4 (react-router's `/clavix/react`, optional), each next to the versions already accepted. `@softistx/alxia-create`'s templates move to Biome 2.6, `@softistx/graxia` 0.20, `@softistx/graxia-graphiql` 0.5 and `@softistx/openapi-codegen` 0.13.1, and its `PEER_RANGES` takes the material range.

## 0.96.1

### Patch Changes

- [#1126](https://github.com/softistx/alxia/pull/1126) [`2f9c575`](https://github.com/softistx/alxia/commit/2f9c575f9122a300ae1fa34b63f3d86d887ba79e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document the Clavix route files with `export const loader = clavix.routes.start.loader;`: React Router's route-exports plugin rejects the destructured `export const { loader } = ...` form.

## 0.96.0

### Minor Changes

- [#1100](https://github.com/softistx/alxia/pull/1100) [`da1ceee`](https://github.com/softistx/alxia/commit/da1ceee5c91cd73908f59988a0f458a2929cbf5e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `accountPictureRelay` takes an optional `send(upstream, source) => Promise<Response>` in place of `signRequest` + `fetch`, for a sender that signs by method and URL, performs the fetch itself and retries on a DPoP nonce challenge. Exactly one of `signRequest` and `send` is required (a union: passing both or neither is a compile error); existing callers are unchanged.

## 0.95.0

### Minor Changes

- [#1091](https://github.com/softistx/alxia/pull/1091) [`81ab2d6`](https://github.com/softistx/alxia/commit/81ab2d604620004f4852c33264531202f027f7fe) Thanks [@SteveGT96](https://github.com/SteveGT96)! - One shared Clavix account-picture route, `GET /media/accounts/:accountId/picture?v=<pictureVersion>`, in two halves. `@softistx/alxia-clavix/picture` adds `clavixPictureHandler({ machine, issuer, authorize })` and `clavixPictureRoute`: the picture is read through the machine client, fetched from the issuer's origin only (no redirect elsewhere), capped in size, checked to be a raster image, and streamed with an `ETag`, a 304 and an immutable private cache; no picture is a 404 and an unreachable Clavix a 503. `@softistx/alxia-react-router/media` adds `accountPictureRelay({ upstream, hasSession, signedOut, signRequest })`, the BFF loader (same-site only, id and version checked first, signed upstream request, streamed answer), and `/media/client` adds `accountPictureUrl(accountId, pictureVersion)`.

## 0.94.4

### Patch Changes

- [#1088](https://github.com/softistx/alxia/pull/1088) [`1987fd1`](https://github.com/softistx/alxia/commit/1987fd15e4e9a65bbdc7d4df631a0c56bd811914) Thanks [@SteveGT96](https://github.com/SteveGT96)! - "Later" on the update notice dismisses only the version on offer. A newer waiting version, or a resume (`visibilitychange`) 30 minutes or more after "Later", shows the notice again; the session-wide `alxia.update-later` flag is gone. `createUpdateNotice`'s `storage` and `key` arguments, `sessionStore`, `UPDATE_LATER_KEY` and `NoticeStorage` are deprecated no-ops; a third `options` argument takes `{ now, target, resumeAfterMs }`.

## 0.94.3

### Patch Changes

- [#1075](https://github.com/softistx/alxia/pull/1075) [`0817888`](https://github.com/softistx/alxia/commit/08178885aa2b370a880cff9e11c74c755209336d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useFetcherAnswer` and `useFetcherPromise` no longer leave a promise pending when the caller re-renders in a way React bails out of (a `setState` to the value it already holds in the same tick as the submit). The answer effect runs every render and compares against the last answer handled, instead of being keyed on the data.

## 0.94.2

### Patch Changes

- [#1072](https://github.com/softistx/alxia/pull/1072) [`c645b5a`](https://github.com/softistx/alxia/commit/c645b5a5940aa35a1251d93369f0fa0a3a9fa1d6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix `twaManifest` leaving the Android navigation bar light in dark mode. It now emits `navigationColorDark` and `navigationDividerColorDark` from `themeColorDark`, or from the web manifest's `user_preferences.color_scheme_dark.theme_color`, and always emits `navigationDividerColor` equal to `navigationColor`.

## 0.94.1

### Patch Changes

- [#1069](https://github.com/softistx/alxia/pull/1069) [`3af2bc0`](https://github.com/softistx/alxia/commit/3af2bc006bd7f919082d556c6eb95697508ffbab) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix `refreshedCookies` and `withRefreshedCookies` dropping the rotated session cookie when the first session read of a request refreshed the tokens. The browser kept the old refresh token, the identity provider saw it replayed and revoked the grant, which signed users out every 15 to 40 minutes.

## 0.94.0

### Minor Changes

- [#1064](https://github.com/softistx/alxia/pull/1064) [`e9432b8`](https://github.com/softistx/alxia/commit/e9432b865bde094b919dc29c03897ba12b10c072) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-react-router/twa`: `assetLinks(config)` serves `/.well-known/assetlinks.json` (Digital Asset Links) from the Android package name and one or more SHA-256 certificate fingerprints, validated when the server is made. With no config the route is not served (404).

- [#1064](https://github.com/softistx/alxia/pull/1064) [`e9432b8`](https://github.com/softistx/alxia/commit/e9432b865bde094b919dc29c03897ba12b10c072) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the TWA kit: `twaManifest(options)` in `@softistx/alxia-react-router/twa` builds Bubblewrap's `twa-manifest.json` from the app's web manifest (pure, validated), and `bunx alxia-react-router twa` reads `twa.config.json`, writes the manifest, runs `bunx @bubblewrap/cli` to generate the Android project and build the signed `.aab` and APK, and prints the signing key's SHA-256 fingerprint for `assetLinks`. The keystore and both passwords come from files of mode 0600 and reach Bubblewrap through its environment, never argv. The command refuses a `directory` that is the root, outside it or holds an `app/` Bubblewrap did not generate, fetches the site's web manifest when the config names no file, and starts the JDK's `keytool` that Bubblewrap downloaded. It appends the Android project's and the secrets' `.gitignore` entries.

## 0.93.0

### Minor Changes

- [#1058](https://github.com/softistx/alxia/pull/1058) [`4a1ea95`](https://github.com/softistx/alxia/commit/4a1ea95f71400730eed18eca05398c7637260951) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixRoutes({ stepUp: { acrValues, prompt? } })`: the start route forwards `acr_values` (and `prompt=login`) in the PAR request on `?step-up=1`, and the callback refuses an id token whose `acr` is not one of them (`acr-mismatch`) or whose `sub` is not the live session's (`subject-mismatch`). A refused step-up keeps the live session: the refusal goes to the sign-in page with the step-up's `next`, and `landing` shows its notice instead of redirecting a live session away. Clavix answers with the weakest requested value the session meets: `['urn:clavix:acr:mfa']` alone accepts passkey users, `['phr']` alone requires a passkey, both is harmless.
  
  New exports: `clavixStepUpUrl`, `ClavixStepUpUrlOptions`, `CLAVIX_STEP_UP_PARAMS`, `ClavixStepUp`, and `safeNext` and `HOME` from `/clavix`. `ClavixRoutes` gained `stepUpUrl`, `OidcErrorCode` gained `acr-mismatch` and `subject-mismatch` (a `switch` over it must handle them), `OidcError` gained `next`, and `oidcClient().signIn(request, options?)` takes `OidcSignInOptions` (`acrValues`, `prompt`). No option, no change.

## 0.92.1

### Patch Changes

- [#1047](https://github.com/softistx/alxia/pull/1047) [`572a4e8`](https://github.com/softistx/alxia/commit/572a4e8457517086a3efb8196be96a46e7539044) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ManagedIdentityCard` (`clavix/react`): the name and e-mail list now takes the rest of the row (`min-w-0 flex-1`), so it no longer collapses to a few pixels and wraps one character per line.

## 0.92.0

### Minor Changes

- [#1042](https://github.com/softistx/alxia/pull/1042) [`eacdeeb`](https://github.com/softistx/alxia/commit/eacdeeb9628fac489700fb91b28f5dcc31826db8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ManagedIdentityCard` takes an optional `href` for an app that links another account page; it defaults to `clavixAccountUrl(issuer)` and goes through the same http/https check. The support-reference copy button of `ClavixNoticeAlert` takes its accessible name from the new `copyReference` message (`clavixMessages` en/fr), so it is translated. The Clavix guide says when to use `clavixNoticeReferenceOf` and when `ClavixNoticeAlert` already draws the reference.

## 0.91.0

### Minor Changes

- [#1039](https://github.com/softistx/alxia/pull/1039) [`c08df42`](https://github.com/softistx/alxia/commit/c08df42c3bc3ede0a94c5eaac138974f9cd632d6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-react-router/clavix/react`: `ClavixNoticeAlert` (the sign-in page's notice as a material `Alert`, with the copyable support reference and the « also sign out of Clavix » link), `clavixNoticeReferenceOf` (for `AuthCard`'s `noticeReference`) and `ManagedIdentityCard` (the account page's read-only identity with a tonal « Manage in Clavix » link), on `@softistx/material` 3.357.0 or later, an optional peer. `/clavix` also exports `clavixAccountUrl(issuer)` (`<issuer>/account`, or `null` for a missing, invalid or non-http(s) issuer) and `clavixAccountMessages` (English and French), and stays free of React.

## 0.90.0

### Minor Changes

- [#1030](https://github.com/softistx/alxia/pull/1030) [`e09a7e9`](https://github.com/softistx/alxia/commit/e09a7e9dcbcb8a4ed45e0c2a0df38714b3b4f077) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-react-router/clavix`: `clavixRoutes()` for a BFF signing in with Clavix, over `/oidc`. It gives the start, callback and sign-out routes (PAR, DPoP, a resource, `offline_access`), provider-only by default with a sign-in landing that stays after a sign-out, a refused sign-in or an expired session, env read at start-up with one `OidcEnvError`, refusal kinds with a support reference and English and French wording, a client that calls the API on its internal origin with the public `htu`, and the `/media` and `/live` relays. Exports `clavixRoutes`, `ClavixRoutesOptions`, `ClavixLanding`, `LandingOptions`, `ClavixNotice`, `ClavixRefusal`, `clavixMessages`, `clavixNoticeText`, `rewritingFetch`, `SessionExpired`, `isExpiredAnswer` and `appendSetCookies`, `ClavixOriginError` (a call outside `api.publicUrl` and `api.internalUrl` is refused before anything is signed), `viewer(request, load)` (the app's viewer query run once per request, an ended session thrown as its redirect), `ClavixRelay`, `ClavixPaths`, `ClavixRoutes`, `ClavixMessages`, `ClavixTone`, `ApiUrls`, `Send`, with the refusal, notice and wording helpers (`clavixRefusalOf`, `clavixNoticeOf`, `clavixToneOf`, `needsReference`, `isSupportReference`, `supportReference`, `CLAVIX_PARAMS`, `CLAVIX_REFUSALS`).

## 0.89.5

### Patch Changes

- [`6e45885`](https://github.com/softistx/alxia/commit/6e458856e531b814ce9eca78c25d5920c11c6978) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `authRefusal` leaves `form` out of a refusal that has a `retryAfter`: material's auth forms word the wait themselves, so the action's `formError` was shown beside their own "Try again in {time}." and said the wait twice (alxia#1021).

## 0.89.4

### Patch Changes

- [`db1f947`](https://github.com/softistx/alxia/commit/db1f9474e05b9ffcd8dbe3f8c04c44dccf3cc3a7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `signIn.signInStep` now carries `throttled: true` and `retryAfter` in its answer for every timed wait (a `429`, or a refusal with `reason: "throttled"`), as the mail-link steps already did. The API's per-IP `429 auth.errors.too-many-attempts` has no `reason`, so a password sign-in form got no `retryAfter` and showed a fixed sentence instead of its countdown. Fixes [#1018](https://github.com/softistx/alxia/issues/1018).

## 0.89.3

### Patch Changes

- [#1016](https://github.com/softistx/alxia/pull/1016) [`8fe2756`](https://github.com/softistx/alxia/commit/8fe275636cf2a4dcc9c7cc8ca14c5b857f321101) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `help check` (and `loadHelpFlows`) now refuse front matter a strict YAML parser rejects: a quoted scalar holding a bare quote (`alt: "A card with an "or" divider"`) fails with the file and line, instead of passing and breaking later on GitHub or in `Bun.YAML.parse`. A doc that loaded before now fails at startup or build, naming the file and line. Double-quoted values decode the YAML 1.2 escapes (`\n`, `\t`, `\\`, `\"`, `\xXX`, `\uXXXX`, `\UXXXXXXXX`, …); a lone surrogate or a trailing backslash is refused.

## 0.89.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1
  - @softistx/alxia-proxy@0.5.2

## 0.89.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0
  - @softistx/alxia-proxy@0.5.1

## 0.89.0

### Minor Changes

- [#1003](https://github.com/softistx/alxia/pull/1003) [`bb955c8`](https://github.com/softistx/alxia/commit/bb955c8b5426dc53cca7ad1a56245690861091ce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Adds `usePushSubscription()` and `usePushStatus()` to `/pwa/react`: the page's side of Web Push. `status` is `available | asking | granted | denied | install-required | unsupported`; `subscribe(vapidPublicKey)` asks for permission only inside the call and returns the subscription's `toJSON()`, `unsubscribe()` returns the endpoint, and nothing prompts on mount or touches `window` while rendering.
  
  Every hook on the page reads one shared state, re-read when the permission changes or the page becomes visible. `subscribe` checks that a service worker is registered before it prompts, shares an in-flight call, and replaces a subscription made with another VAPID key (the old endpoint is in `replaced`); on a browser without Web Push both calls resolve `null`.

- [#1002](https://github.com/softistx/alxia/pull/1002) [`5bf5a1e`](https://github.com/softistx/alxia/commit/5bf5a1e0622d819bef13dd2e8ccbca3e04d0445a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Adds `handlePush` and `handleNotificationClick` to `/pwa/worker`, and `startWorker({ push: true })` (or `push: { fallbackTitle, icon, badge }`) to register them. A push shows its `{ title, body?, url?, tag? }` payload, or a generic title when there is none; a click focuses or opens a same-origin `url` and refuses a cross-origin one. Off by default: a worker without `push` is unchanged.

### Patch Changes

- [#998](https://github.com/softistx/alxia/pull/998) [`de7a23b`](https://github.com/softistx/alxia/commit/de7a23b7c1cfdcd2962bccaf40ca77effe4af849) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Splits the `/oidc` client into a context resolved once and one module per concern (refresh, user, callback, logout). No change to its behaviour or its exports.

## 0.88.0

### Minor Changes

- [#992](https://github.com/softistx/alxia/pull/992) [`75d0c5a`](https://github.com/softistx/alxia/commit/75d0c5a0b626171c90d3d7f5c1fa942d9e4d2b4d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `/oidc` takes less glue: `oidcFromEnv()` reads the issuer, client, secrets (from `_FILE` variables too), redirect URI and cookie name and post-logout address from `OIDC_*` variables (a `_FILE` must be readable by its owner only; `secure` stays an `oidcClient` option) and lists every start-up problem in one `OidcEnvError`; `signInRoute`, `callbackRoute` and `signOutRoute` are the three route modules (sign-out is RP-initiated through `end_session_endpoint` when discovery announces it, else it ends the local session only); `dpopFetch(oidc, user)` calls an API with `Authorization: DPoP` (or `Bearer`) and a fresh proof (`htm`, `htu`, `ath`, `jti`), retries once on `use_dpop_nonce`, and refreshes an ended token from the last user it got; so does the new `oidc.refresh(user)`, which starts from the user's own tokens and not the request's cookie, so an issuer that rotates refresh tokens never sees a spent one. `oidc.refresh(user, { force })` refreshes on demand (a forced refresh inside the new `refreshFlightMs` window, 10 s by default, shares the flight under way); `dpopFetch` takes an `onUser` option called with the new user each time the access token or its expiry changes (parallel calls sharing one refresh report it once), whose `headers` hold the `Set-Cookie` to pass on; a `refreshFlightMs` that is not finite or outside 0 to 2147483647 throws a `TypeError` at `oidcClient()`; `oidcFromEnv` takes an injectable `statFile` beside `readFile`, requires `https:` for the issuer and redirect URIs (`http:` only on loopback) and refuses a `_FILE` value with whitespace inside. `OidcUser` gains `fetch`, the client's own fetcher.

### Patch Changes

- Updated dependencies []:
  - @softistx/alxia-proxy@0.5.0

## 0.87.0

### Minor Changes

- [#982](https://github.com/softistx/alxia/pull/982) [`851b9ce`](https://github.com/softistx/alxia/commit/851b9ce7aa967b0e49f854302296c8f90a9785a8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useJsonFetcher(...).post(body)` now resolves with the action's parsed JSON answer (a refusal included), so `const answer = await fetcher.post(...)` works. Its type changes from `Promise<void>` to `Promise<Answer | undefined>` (a caller that typed `post` as returning `Promise<void>` no longer compiles and must widen it). It settles once the fetcher is idle again, and resolves with `undefined` when a newer `post` replaced the call, the component unmounted or the action answered nothing; a `submit` that throws still rejects. `fetcher.data` is still set and callers ignoring the result are unaffected. [#981](https://github.com/softistx/alxia/issues/981)

  Migration: a handler typed `() => void | Promise<void>` that returns `post(...)` no longer typechecks, for example a confirm dialog's `onConfirm={() => post(...)}`. Write `onConfirm={() => { void post(...) }}` to ignore the answer. `async () => { await post(...) }` also typechecks, but it keeps the dialog open until the answer arrives, so focus returns later than with `void post(...)`: use it only when that is wanted.

## 0.86.4

### Patch Changes

- [#975](https://github.com/softistx/alxia/pull/975) [`e2f4e71`](https://github.com/softistx/alxia/commit/e2f4e71f06e8acd3b0396c412fa49a3345398602) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graphql-client` 0.13: the optional peer range is now `^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0 || ^0.13.0`. 0.13 only adds `client.watchQuery`, which the package does not use. The specs run against 0.13.

## 0.86.3

### Patch Changes

- [#971](https://github.com/softistx/alxia/pull/971) [`05acdbc`](https://github.com/softistx/alxia/commit/05acdbcc951e2881d23c6974f447994ce17063dc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graphql-client` 0.12: the optional peer range is now `^0.9.0 || ^0.10.0 || ^0.11.0 || ^0.12.0`. The package uses neither `queryIncremental` nor `hasNext`, which 0.12 removes or replaces; `/subscription/react` only uses `useSubscription`. The specs run against 0.12.

## 0.86.2

### Patch Changes

- [#953](https://github.com/softistx/alxia/pull/953) [`1763cfc`](https://github.com/softistx/alxia/commit/1763cfc711ea9f62a4906162d80ad2634a7b3531) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graphql-client` 0.11: the optional peer range is now `^0.9.0 || ^0.10.0 || ^0.11.0`. 0.11 only adds deprecations (`normalizedCache`, the cache and `fetchPolicy` options, `client.cache`, `./react`); `/subscription/react` still uses `@softistx/graphql-client/react` until its move to riva. The `/subscription/react` specs run against 0.11.

## 0.86.1

### Patch Changes

- [#950](https://github.com/softistx/alxia/pull/950) [`abdeb0e`](https://github.com/softistx/alxia/commit/abdeb0e90f2bfd39d8c347a16c3938842f9d56d8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accept `@softistx/graphql-client` 0.10: the optional peer range is now `^0.9.0 || ^0.10.0` (0.9 stays so existing consumers are not forced). The `/subscription/react` specs run against 0.10.

## 0.86.0

### Minor Changes

- [#942](https://github.com/softistx/alxia/pull/942) [`92e54bf`](https://github.com/softistx/alxia/commit/92e54bfe1e5022fc5a8549225903c06feccc8968) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The service worker precaches the app shell by default (`precacheRoutes: 'shell'`: the manifest, the client entry and the root stylesheets, plus the offline page and your fonts), not every route's code. A real app precached about 390 files (about 10 MB) and its worker stayed "installing" for 15 to 30 seconds; route chunks are now cached the first time they load. Pass `precacheRoutes: 'all'` to keep the old list. New: `maxPrecacheBytes` (4 MiB by default) fails the build past a cap, `precacheFiles` precaches files such as the manifest icons, and a directory such as `/assets/icons/` is never listed.

## 0.85.0

### Minor Changes

- [#940](https://github.com/softistx/alxia/pull/940) [`5040f6f`](https://github.com/softistx/alxia/commit/5040f6f1ba76d6357e44db941a7b90ad98b995d2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `alxia({ worker: { precacheRoutes } })` and `buildWorker({ precacheRoutes })` choose which routes' code the service worker precaches: `"all"` (the default, unchanged), `"root"` (the client entry and the root route with their imports and CSS, plus the offline page and `precacheAssets`), or a `RegExp` or `(routeId) => boolean` over the route ids that adds the matching routes to those. The other routes are cached when visited, so an app with many routes no longer downloads them all on its first visit. `precacheList(manifest, routes)` takes the same option, `PrecacheRoutes` is exported from `/pwa`, and `injectedPrecache()` is exported from `/pwa/worker`. Fixes [#938](https://github.com/softistx/alxia/issues/938).

## 0.84.2

### Patch Changes

- [#936](https://github.com/softistx/alxia/pull/936) [`14b29f7`](https://github.com/softistx/alxia/commit/14b29f711dff404b0d88e55ea60664dff61234bb) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Republishes 0.84.0, whose CI publishes (0.84.0 and 0.84.1) never reached npm. **Breaking (from 0.83):** the optional peer `@nxgt/graphql-client` is replaced by `@softistx/graphql-client ^0.9.0`; see the 0.84.0 entry for the migration. No code change since 0.84.0.

## 0.84.1

### Patch Changes

- [#934](https://github.com/softistx/alxia/pull/934) [`0f14220`](https://github.com/softistx/alxia/commit/0f1422052b3cf6ad58f4cb5195235abaff01f5ee) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Republishes 0.84.0, whose CI publish never reached npm: the artifact check could not see the restricted peer. **Breaking (from 0.83):** the optional peer `@nxgt/graphql-client` is replaced by `@softistx/graphql-client ^0.9.0`; see the 0.84.0 entry for the migration. No code change since 0.84.0.

## 0.84.0

### Minor Changes

- [#932](https://github.com/softistx/alxia/pull/932) [`1543355`](https://github.com/softistx/alxia/commit/154335583c5b15795cde931f28d3e4e307eeeea8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - **Breaking (0.x minor):** the optional peer `@nxgt/graphql-client >=0.7.0 <0.9.0` is replaced by `@softistx/graphql-client ^0.9.0`, so 0.7 and 0.8 are no longer accepted. Consumers of `/subscription/react` install the new package (`bun add @softistx/graphql-client`, and remove `@nxgt/graphql-client`) and change their imports from `@nxgt/graphql-client` and `@nxgt/graphql-client/react` to `@softistx/graphql-client` and `@softistx/graphql-client/react`. The API is unchanged.

## 0.83.1

### Patch Changes

- [#924](https://github.com/softistx/alxia/pull/924) [`9e81713`](https://github.com/softistx/alxia/commit/9e81713c5cb4e1b609aa429b454fd482a0d37f32) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Accepts `@nxgt/graphql-client` 0.8.

## 0.83.0

### Minor Changes

- [#917](https://github.com/softistx/alxia/pull/917) [`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The packages move to the `@softistx` scope. Nothing else changes: same code, same API, same versions line.
  
  | Was                      | Is                                |
  | ------------------------ | --------------------------------- |
  | `@alxia/core`            | `@softistx/alxia`                 |
  | `@alxia/access`          | `@softistx/alxia-access`          |
  | `@alxia/cache`           | `@softistx/alxia-cache`           |
  | `@alxia/clavix`          | `@softistx/alxia-clavix`          |
  | `@alxia/compress`        | `@softistx/alxia-compress`        |
  | `@alxia/context-storage` | `@softistx/alxia-context-storage` |
  | `@alxia/cors`            | `@softistx/alxia-cors`            |
  | `@alxia/create`          | `@softistx/alxia-create`          |
  | `@alxia/di`              | `@softistx/alxia-di`              |
  | `@alxia/env`             | `@softistx/alxia-env`             |
  | `@alxia/events`          | `@softistx/alxia-events`          |
  | `@alxia/graphql`         | `@softistx/alxia-graphql`         |
  | `@alxia/i18n`            | `@softistx/alxia-i18n`            |
  | `@alxia/janus`           | `@softistx/alxia-janus`           |
  | `@alxia/jwt`             | `@softistx/alxia-jwt`             |
  | `@alxia/language`        | `@softistx/alxia-language`        |
  | `@alxia/logger`          | `@softistx/alxia-logger`          |
  | `@alxia/media`           | `@softistx/alxia-media`           |
  | `@alxia/modules`         | `@softistx/alxia-modules`         |
  | `@alxia/openapi`         | `@softistx/alxia-openapi`         |
  | `@alxia/proxy`           | `@softistx/alxia-proxy`           |
  | `@alxia/rate-limit`      | `@softistx/alxia-rate-limit`      |
  | `@alxia/react-router`    | `@softistx/alxia-react-router`    |
  | `@alxia/records`         | `@softistx/alxia-records`         |
  | `@alxia/redis`           | `@softistx/alxia-redis`           |
  | `@alxia/secure-headers`  | `@softistx/alxia-secure-headers`  |
  | `@alxia/telemetry`       | `@softistx/alxia-telemetry`       |
  | `@alxia/tenancy`         | `@softistx/alxia-tenancy`         |
  | `@alxia/zod`             | `@softistx/alxia-zod`             |
  
  To migrate, replace the dependencies in `package.json` and the imports in your code (`@alxia/core/testing` becomes `@softistx/alxia/testing`). The one-liner codemod is in `packages/core/docs/guide/migrating-from-alxia-scope.md`. `@softistx/alxia-graphql` now peers on `@softistx/graxia` `^0.15.0` and `@softistx/graxia-graphiql` `^0.3.0` (the renamed `@graxia/core` and `@graxia/graphiql`): move graxia in the same change. New projects from `bunx @softistx/alxia-create` get the new names. The old `@alxia/*` names are deprecated and receive no further releases.

### Patch Changes

- Updated dependencies [[`71c11df`](https://github.com/softistx/alxia/commit/71c11df0a6c92d5d3bfa699fb1ca2b7345d51e89)]:
  - @softistx/alxia@0.28.0
  - @softistx/alxia-proxy@0.5.0

## 0.82.2

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0
  - @alxia/proxy@0.4.18

## 0.82.1

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0
  - @alxia/proxy@0.4.17

## 0.82.0

### Minor Changes

- [#860](https://github.com/softistx/alxia/pull/860) [`ce9ab90`](https://github.com/softistx/alxia/commit/ce9ab90ded301a4763c3085a650f6e8d3df3f171) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/oidc`: `oidcClient({ revokeOnLogout: true })` makes `logout` revoke the refresh token and the access token at the issuer's `revocation_endpoint` (RFC 7009), with the token endpoint's client authentication and DPoP proof. A stalled endpoint is aborted after `revokeTimeoutMs` (3000 ms by default). A failure never blocks the sign-out and goes to the new `onRevokeError` hook (`OidcError` code `revoke-failed`). Off by default. `oidcClient` throws a `TypeError` at construction when `revokeTimeoutMs` is not a positive finite number.

## 0.81.0

### Minor Changes

- [#843](https://github.com/softistx/alxia/pull/843) [`c888255`](https://github.com/softistx/alxia/commit/c888255c39d391de9ac8790cfbb539c577c35783) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useStepUpRunner`: `post` may return a promise of the outcome, which settles `run()`; an error thrown by `post` (sync or async, replay included) now rejects `run()` instead of resolving `'cancelled'`; a run replaced by another settles with its own promise's outcome and never takes the next run's answer; `dismissNotice()` clears `confirmedNotice` without a new run (also on `useStepUpReplay`). Fixes [#842](https://github.com/softistx/alxia/issues/842).

## 0.80.0

### Minor Changes

- [#827](https://github.com/softistx/alxia/pull/827) [`7ed78ba`](https://github.com/softistx/alxia/commit/7ed78bae0f9f749e279d1c0fa11534dd54068237) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useStepUpRunner` to `@alxia/react-router/session/react`: `run(request)` posts a sensitive action and resolves with its outcome or `'cancelled'`, opens the step-up when the answer asks for it and replays the same request once confirmed, and a cancelled dialog or a newer `run` resolves the pending run as `'cancelled'`.

## 0.79.0

### Minor Changes

- [#823](https://github.com/softistx/alxia/pull/823) [`f1b0e43`](https://github.com/softistx/alxia/commit/f1b0e43b05762dbba124c7e1c63ee03f429b6e16) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/errors` exports `isThrottledReason(error)`, true for a refusal whose `reason` is `'throttled'`, so an app's `refused` callback no longer matches the raw reason string. `attemptsLeftOf` now answers `undefined` for a throttled refusal, even one that carries `attemptsLeft: 0`: a rate limit spends no try, so a challenge that is only throttled is not read as spent.

## 0.78.0

### Minor Changes

- [#820](https://github.com/softistx/alxia/pull/820) [`19810c1`](https://github.com/softistx/alxia/commit/19810c1fe5c0beb435a82afd90a0409a5200aa19) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `signInFlow`'s `signInStep` carries the wait of a throttled refusal (`reason: 'throttled'`) in its stayed answer: `throttled: true` and `retryAfter` (seconds, when the API gives them) beside `formError`, so a verification-code field can lock Confirm for the wait. Additive: `codeRefusal` still returns a string, and `SignInFormError` gains two optional members.

## 0.77.1

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0
  - @alxia/proxy@0.4.16

## 0.77.0

### Minor Changes

- [#816](https://github.com/softistx/alxia/pull/816) [`cd17cbd`](https://github.com/softistx/alxia/commit/cd17cbd73144d5d2bde2b67d4c24c31598e07526) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `signInFlow`'s `codeRefusal` words a throttled second-factor refusal. A refusal with `reason: 'throttled'` now answers "Too many tries, wait N min." (`retryAfter` rounded up to minutes), or "Try again later." when the API sent no `retryAfter`, instead of the invalid-code text. Word it with the new optional `throttled(minutes, language)` option of `signInFlow` (English and French by default). [#813](https://github.com/softistx/alxia/issues/813)

- [#815](https://github.com/softistx/alxia/pull/815) [`17bcc41`](https://github.com/softistx/alxia/commit/17bcc41a2293a532979714d12f3952388fc200ba) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `useLinkFragment({ drop? })` in `@alxia/react-router/session/react`, the fragment twin of `useLinkParam` for a mail link whose code travels after the `#` (`/accept#<code>`, which never reaches a server, a log or a `Referer`). It returns the decoded fragment, read once: `undefined` until the page has hydrated, `null` when absent or empty. `drop: true` removes it from the address bar with `history.replaceState` (history state, path and query kept), and the value survives React Strict Mode's second effect run. Renders on the server. Additive; `LinkFragmentOptions` is exported. Fixes [#812](https://github.com/softistx/alxia/issues/812).

## 0.76.0

### Minor Changes

- [#810](https://github.com/softistx/alxia/pull/810) [`a04baa4`](https://github.com/softistx/alxia/commit/a04baa4c7519e0ba07787d7be9a4ab8f439fe1f4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useSignOut` takes a return path: `useSignOut({ next })`, or per call `signOut({ next })` (the call's wins). It is posted as `{ next }` instead of `{}`, and `signIn.signOut` redirects to `${paths.signIn}?signed-out=1&next=<path>`, so the user lands there after signing in again. `next` goes through `safeNext` on both sides: a path that leaves the site is not posted, and one that arrives is dropped (today's redirect). Leaving it out changes nothing, and an explicit `to` still wins. `signOut` now accepts an optional `SignOutCall`, and `SignOutCall` and `signOutBody` are exported. Fixes [#809](https://github.com/softistx/alxia/issues/809).

## 0.75.0

### Minor Changes

- [#806](https://github.com/softistx/alxia/pull/806) [`29b11e8`](https://github.com/softistx/alxia/commit/29b11e824576455bcf50530f679d5e979ef7c413) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `HelpPanel` takes `sheetProps`, forwarded to the lazily loaded sheet next to `help`, `roles`, `open` and `onOpenChange` (which it cannot override). `HelpPanel` is generic over the sheet's props: `sheetProps` is required when the sheet declares props beyond `HelpPanelSheetProps`, typed by them, and absent otherwise. `HelpPanelProps` is now generic over the sheet's props (`HelpPanelProps<Sheet>`, defaulting to `HelpPanelSheetProps`, so existing code compiles unchanged), and `HelpPanelSheetExtra` and `HelpPanelSheetPropsProp` are exported. No React context of the app is needed to give the sheet data. Fixes [#805](https://github.com/softistx/alxia/issues/805).

## 0.74.0

### Minor Changes

- [#803](https://github.com/softistx/alxia/pull/803) [`a42a20f`](https://github.com/softistx/alxia/commit/a42a20fd3ef2e4dfd9de05de3fab71fa3a80dc8a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/help` exports `HelpPanel`, the help button with its sheet loaded on the first open (flows and sheet chunk together, one `onLoadError` and a retry on failure, no double load), and `useGuideRole` with `highestGuideRole`, the picked role and guide URL of a role guide reader. Both are headless: the button, the sheet, the role picker and the PDF reader stay the app's own components. Fixes [#802](https://github.com/softistx/alxia/issues/802).

## 0.73.0

### Minor Changes

- [#799](https://github.com/softistx/alxia/pull/799) [`f43cb3a`](https://github.com/softistx/alxia/commit/f43cb3a720bc932f226e4413a21a154d8330a1bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `/oidc`: the relying party pushes its authorization request (RFC 9126) and binds tokens with DPoP (RFC 9449). `par: 'auto' | 'always' | 'never'` (`'auto'` by default pushes when discovery says `require_pushed_authorization_requests: true`, to the `pushed_authorization_request_endpoint` with the client authentication of `/token`, and redirects with `client_id` and `request_uri`); `dpop: { alg?: 'ES256' | 'EdDSA' }` (off by default) makes a key pair per sign-in, kept in the sealed cookies, sends a proof at `/token` for the code and the refresh, retries once on `use_dpop_nonce`, and gives `OidcUser.dpop` (`proof`, `headers`, `fetch`) to sign calls to a resource. `generateDpopKey` and `signDpopProof` are exported. New error code `par-failed`.
  
  `OidcUser` gains a `dpop` field (`null` unless the tokens are DPoP-bound): a hand-built `OidcUser` in a test double needs `dpop: null`.

## 0.72.0

### Minor Changes

- [#782](https://github.com/softistx/alxia/pull/782) [`c6033ed`](https://github.com/softistx/alxia/commit/c6033ed4b8ec395da5538dc52eb98ac6bbc6b2f3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `oauthConsent` takes `origin`, the app's public origin that `mcpRelay({ consent: { origin } })` already takes: its scheme picks the binding cookie's name (`__Host-alxia_oauth_request` over HTTPS), as it does for the relay that wrote it. Without it the name still follows the request's scheme, which is `http:` behind a proxy that ends TLS without a trusted `X-Forwarded-Proto`, so `requireBinding` answered the expired state to every request. `boundConsentRequest(request, origin?)` and `consentBindingOf(request, header?, origin?)` take it too. `oauthConsent` throws a `TypeError` for an `origin` that is not an http(s) origin.

- [#779](https://github.com/softistx/alxia/pull/779) [`882cdf4`](https://github.com/softistx/alxia/commit/882cdf44c39d190e15dcb312a3ce057ae07a2fce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `useFetcherDone(fetcher, isDone, onDone)` in `@alxia/react-router/fetcher`: calls `onDone` once for each new fetcher answer that `isDone(data)` accepts, when the fetcher is idle. The data present at mount counts as handled, so a dialog or section that opens again does not react to a success it already handled. Replaces the guard hook each app wrote.

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0
  - @alxia/proxy@0.4.15

## 0.71.0

### Minor Changes

- [#777](https://github.com/softistx/alxia/pull/777) [`862a67a`](https://github.com/softistx/alxia/commit/862a67a9979a404efec6c06713146efa445171f7) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Bind a pending consent request to the browser that opened it. `mcpRelay` sets an httpOnly, `SameSite=Lax` cookie naming the request when `/oauth/authorize` redirects to the app's own origin and consent path (`consent: { path?, origin? }`, `consent: false` to turn it off; never for a foreign-origin `Location`). `oauthConsent` reads it, passes `caller(request, binding)` a `ConsentBinding` (`{ requestId, headers }`), and with `requireBinding: true` answers the expired state to a request this browser did not open. `CONSENT_*` names and the binding helpers are exported from `/oauth`, the four names from `/mcp`; `bindingHeader` renames the header. `caller` now takes `(request, binding)`: an existing one-argument `caller` still works. Over HTTPS only the `__Host-` cookie is read. Fixes [#774](https://github.com/softistx/alxia/issues/774).

## 0.70.0

### Minor Changes

- [#770](https://github.com/softistx/alxia/pull/770) [`bbb933e`](https://github.com/softistx/alxia/commit/bbb933eb83e9b1205ccecc2000ddf7eb06dc0ab3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useLinkPost` posts to another route's action: `useLinkPost({ action: '/auth/resend' })` fixes the target for the hook, and `send(body, { action })` overrides it for one call (like `useJsonFetcher`'s `post(body, to)`). A component rendered on every page, such as a shell banner, now resolves the same `LinkRefusal` as a page form instead of keeping a hand-written fetcher. New exported `LinkPostOptions` type. Without an action the post still goes to the page's own.

## 0.69.1

### Patch Changes

- [#767](https://github.com/softistx/alxia/pull/767) [`b293104`](https://github.com/softistx/alxia/commit/b293104a65f8a3808a216d1eb06f0af76bcc6784) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `links.spendToken` keeps the wait of a throttled spend: an API refusal whose code is `codes.mailThrottled` (one code or a list, as for `requestLink`) stays on the page as a 429 with `throttled: true` and `retryAfter` (from `retryAfterOf(error)`, when the API gives it), so `answerOf(spent)` answers what `useLinkPost()` reads. `Spent`'s refusal is the new exported `SpentRefusal` type (`FormErrors` plus `throttled?` and `retryAfter?`).

## 0.69.0

### Minor Changes

- [#763](https://github.com/softistx/alxia/pull/763) [`1356117`](https://github.com/softistx/alxia/commit/13561172e68c751e3dbb11d33be2dd0b9dda4f05) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/session/react` exports `useLinkPost()` and the pure `refusalOf(answer)`. `send(body)` posts JSON to the page's action and resolves the form refusal `{ form, retryAfter, email }` (from `formError`, `retryAfter` and `fieldErrors.email`), or `undefined` when nothing was refused or a navigation aborted the post. `LinkAnswer` and `LinkRefusal` are exported.

## 0.68.0

### Minor Changes

- [#754](https://github.com/softistx/alxia/pull/754) [`bf810db`](https://github.com/softistx/alxia/commit/bf810db2162699be6f2bd20c287dd5317ca50372) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A link route can answer a `fetch` caller with its redirects as data. `@alxia/react-router/session` exports `handOver(response)` and `handingOver(action)`: `handOver` turns a 3xx with a `Location` into a 200 `{ redirect: location }` (`replace: true` for a `replace()` redirect), keeping the other headers (the cookies); `handingOver` wraps an action and does it, for a returned or a thrown redirect (the 302 `linkArgs` throws for a refused token), only when the request carries the `X-Alxia-Link: json` header, so a native form post or a `<Form>` keeps its redirect. `@alxia/react-router/session/model` exports `postLinkRequest(path, email, options?)` and `postLinkArgs(path, body, fields, options?)`, which send that header (`LINK_JSON_HEADER`) and return the refusal shape of a promise-based auth form (`{ form, retryAfter, ...fields }`, or `undefined` when accepted or a redirect is followed); the options are `fetch`, `navigate(location, { replace })` and `unreachable` (the failure message), with the types `LinkPostRefusal` and `LinkPostOptions`. Additive.

- [#752](https://github.com/softistx/alxia/pull/752) [`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/api-keys` lists a user's API keys, creates one behind a step-up (the secret is answered once, `no-store`) and revokes one. `oauthConsent` takes `choices` and `requireBound`, so a consent page can bind the grant to what the user picks: the loader answers `{ pending, viewer, choices }`, the action passes the posted `bound: { type, id }` to `approve`, and `useConsent`'s `approve(bound)` posts it. `mcpRelay` now reads its paths from `MCP_RELAY_PATHS` of `@alxia/core`, which `/mcp` imports at runtime.

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0
  - @alxia/proxy@0.4.14

## 0.67.1

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0
  - @alxia/proxy@0.4.13

## 0.67.0

### Minor Changes

- [#745](https://github.com/softistx/alxia/pull/745) [`5df43b6`](https://github.com/softistx/alxia/commit/5df43b6a80ae68de04799fce9adefef751d99767) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/lists` adds `nodesOf(connection)`, the nodes of a GraphQL connection's `edges { node }` in order as a new array: `[]` for a `null` or `undefined` connection or `edges`, a `null` edge or node skipped, the node type inferred from the connection (`EdgesConnection`).

## 0.66.0

### Minor Changes

- [#740](https://github.com/softistx/alxia/pull/740) [`28ae4cb`](https://github.com/softistx/alxia/commit/28ae4cb5514dc2d47eb28bf1611411b2ef82276f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/lists` adds `connectionPage(wanted, pageSize, fetchPage, { maxFirst })`, a loader's numbered page (`?page=3`) over a GraphQL connection paged by cursor: it walks `fetchPage(first, after)` from the start along `endCursor`, never asking more than `maxFirst` rows (default `100`), answers `{ rows, total, page, pageCount, skip }` with the page's rows alone, and gives the last page when the one wanted is past it.

- [#742](https://github.com/softistx/alxia/pull/742) [`916af47`](https://github.com/softistx/alxia/commit/916af471e3616a196df1055bde90575479009f9c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `oidcClient` takes `tokenParams`, extra parameters of the token request (for example `{ resource: 'https://api.example' }`, RFC 8707), sent beside `authorizationParams` on the code exchange and on every refresh. The parameters the flow owns (`grant_type`, `code`, `redirect_uri`, `code_verifier`, `refresh_token`, `scope`) win over them.

## 0.65.0

### Minor Changes

- [#737](https://github.com/softistx/alxia/pull/737) [`72cac54`](https://github.com/softistx/alxia/commit/72cac549fd5636c9d712f642b685646546cc9162) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New subpath `@alxia/react-router/oidc`: a BFF as the relying party of an external OpenID Connect issuer. `oidcClient({ issuer, clientId, clientSecret?, redirectUri, secret, name, secure, … })` gives `signIn` (authorization code + PKCE S256, state and nonce in a short-lived `__Host-` challenge cookie), `callback` (state check, code exchange with `client_secret_basic`, id token validated against the issuer's JWKS: `iss`, `aud`, `exp`, `nonce`), `oidcUser` and `requireOidcUser` (a sealed `__Host-` token cookie, single-flight refresh before expiry, a redirect to sign-in with a safe `next`) and `logout` (RP-initiated, with `id_token_hint`). `jose` 6 is a new optional peer, for `/oidc`.

## 0.64.0

### Minor Changes

- [#735](https://github.com/softistx/alxia/pull/735) [`76f60b7`](https://github.com/softistx/alxia/commit/76f60b731f46b93671a12d5886bd25f7e6b208d4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `isRouteRefusal(value)` and `routeRefusalStatus(value)` to `/errors`, re-exported from `/oauth`, so an app recognises the refusals `oauthConsent` throws (a React Router `data(body, { status })` value or a `Response`) and reads their status without checking React Router's internals.

## 0.63.1

### Patch Changes

- [#731](https://github.com/softistx/alxia/pull/731) [`4ebe6a0`](https://github.com/softistx/alxia/commit/4ebe6a0e65daef50cbdcf27fa56f09a050dfd83f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useFetcherPromise` no longer hangs when a submission ends, the fetcher idle again, without a new answer (the action answered `null`, `undefined` or the same data): the Promise now rejects with the new `FetcherPromiseNoAnswer`.

## 0.63.0

### Minor Changes

- [#727](https://github.com/softistx/alxia/pull/727) [`33c19a2`](https://github.com/softistx/alxia/commit/33c19a2f7a8cf4f69b2f609eb04b7f6b3eec2d12) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `sessionCookies` takes `challengeHostPrefix: true` to name the challenge cookie `__Host-<name>` instead of `__Secure-<name>` (with `secure`), so a sibling subdomain cannot plant a cookie of the same name. It needs `challengePath: '/'` and throws a `TypeError` otherwise; off by default.

### Patch Changes

- [#724](https://github.com/softistx/alxia/pull/724) [`5df1172`](https://github.com/softistx/alxia/commit/5df11728d28e76f0b054f85d4e0dfad8b491c7ff) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Develops and tests against `@softistx/janus` 0.56. `signInFlow` and the token-page helpers offer no magic-link sign-in of their own, so nothing changes for an app that disables it (`janus({ magicLink: { enabled: false } })`).

## 0.62.0

### Minor Changes

- [#725](https://github.com/softistx/alxia/pull/725) [`0dfaaa5`](https://github.com/softistx/alxia/commit/0dfaaa5c4150ba235cb3cd915c0e62cd028778f0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `/errors` exports `requireSameSite(request, from?)`, the same-site guard for any POST, a native form or JSON. It throws the 403 `Cross-site request refused` of `readJson` for `Origin: null`, a foreign `Origin` and a `Sec-Fetch-Site` of `cross-site` or `same-site`, reads headers only, and lets a request with neither header through. The reference origin is the request's own (right for multi-tenant hosts), or `{ origin }` (a string or getter), or a `jsonActions()` instance. The session steps' `samesitePost` is built on it.

## 0.61.0

### Minor Changes

- [#702](https://github.com/softistx/alxia/pull/702) [`ab894eb`](https://github.com/softistx/alxia/commit/ab894ebbc84f867709c37fc2ccd791a05fbbfc73) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(react-router): new `/navigation` subpath with `useFocusOnNavigate` (focus the page heading after a client navigation) and `useRouteTransition` (a fade flag only when the pathname changes) ([#695](https://github.com/softistx/alxia/issues/695))

- [`0a5d57b`](https://github.com/softistx/alxia/commit/0a5d57b2f3bab827d623dd2a16a9330e0b432576) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(react-router): `/pwa` gains `fontPrecachePattern` (the `precacheAssets` regex for hashed woff2 files from a list of family stems) and `themeColorHex` / `themeColors` (a theme's hex or oklch colour tokens as the hex a manifest and a `theme-color` meta need) ([#696](https://github.com/softistx/alxia/issues/696))

### Patch Changes

- Updated dependencies []:
  - @alxia/proxy@0.4.12

## 0.60.0

### Minor Changes

- [#698](https://github.com/softistx/alxia/pull/698) [`789d858`](https://github.com/softistx/alxia/commit/789d858975c3abcf7539483c7de725ba39d1864a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `help check` counts a cited layout route as covering the screens under it, as `useHelpFlows` already does at runtime, so a flow no longer has to list every leaf route. `FlatRoute` gains `ancestors`, the ids of the routes above it.

- [#699](https://github.com/softistx/alxia/pull/699) [`8844b35`](https://github.com/softistx/alxia/commit/8844b35aa7cf3df07fc1e5ed00083630c9bcb011) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(react-router): `/errors` exports `isStaleVersion(error)`, true for a 409 `ApiError` whose code ends with `.errors.stale-version` ([#694](https://github.com/softistx/alxia/issues/694))

## 0.59.0

### Minor Changes

- [#684](https://github.com/softistx/alxia/pull/684) [`f4bfaec`](https://github.com/softistx/alxia/commit/f4bfaeceb15ccbb6cdd8b4190dac05ab16e13132) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `alxia()` adds hosts to Vite's `server.allowedHosts` and `preview.allowedHosts`: the new `allowedHosts` option and the comma-separated `DEV_ALLOWED_HOSTS` variable, for a dev tunnel on a public hostname. The app's own hosts are kept, `allowedHosts: true` stays `true`, and alxia never sets it.

- [#691](https://github.com/softistx/alxia/pull/691) [`24126e7`](https://github.com/softistx/alxia/commit/24126e7e2d6b50d04c4831330f076199c55c121b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `authRefusal(answer, fields)` to `@alxia/react-router/fetcher`: it maps an auth route action's answer (`sent`, `formError`, `retryAfter`, `fieldErrors`) to the refusal an auth form's `onSubmit` returns (`form`, `retryAfter`, one entry per listed field), or `undefined` when the answer was sent. Also exports `AuthAnswer` and `AuthRefusal`.

### Patch Changes

- Updated dependencies [[`72bd16e`](https://github.com/softistx/alxia/commit/72bd16e4638a1c3f155c66337e7176f0d94d5660)]:
  - @alxia/core@0.21.1

## 0.58.1

### Patch Changes

- [#677](https://github.com/softistx/alxia/pull/677) [`af5bcd0`](https://github.com/softistx/alxia/commit/af5bcd07d43aa4146e5220acb3c1fd7733050e5c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useSectionSave` and `useRowSave` return an `onSubmit` that takes a form event (`event?: BaseSyntheticEvent`, as React Hook Form's own `handleSubmit` does), instead of `event?: never`, so it fits `<form onSubmit>` and a `FormEventHandler` prop without a cast. `SectionForm.handleSubmit` is typed the same way.
- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0
  - @alxia/proxy@0.4.12

## 0.58.0

### Minor Changes

- [#665](https://github.com/softistx/alxia/pull/665) [`0c2fb2c`](https://github.com/softistx/alxia/commit/0c2fb2cd701b717b31b19f32249bf1113d5c4a5b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(react-router): `uploadMedia` takes a `query` option (`?fx=0.4&fy=0.6` on the `PUT`), and `MediaUploadError` carries the refusal's JSON `body` ([#663](https://github.com/softistx/alxia/issues/663))

- [#666](https://github.com/softistx/alxia/pull/666) [`d779612`](https://github.com/softistx/alxia/commit/d77961296b533af76e2a54a94a098b060e7d8afc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/help`: per-role flow docs (`docs/flows/<name>.<lang>.md`, a front-matter with `id`, `title`, `roles`, `routes` and per-step `captures`, one `##` section per step, four WebP captures per screenshot). `loadHelpFlows` parses and validates them at build time from `import.meta.glob`, with errors naming the file and line, and resolves the captures to URLs; `useHelpFlows` (and the pure `resolveHelp`) answers the flows of the current route matches and the user's roles, the role to preselect and the other roles, falling back to the role overviews, in the shape of the `HelpSheet` of `@softistx/material`. `@alxia/react-router/help/check` and `alxia-react-router help check` fail the green bar when a screen route is covered by no flow (with an ignore list), a flow cites an unknown route, or a capture is missing. Fixes [#664](https://github.com/softistx/alxia/issues/664).

- [#657](https://github.com/softistx/alxia/pull/657) [`c481504`](https://github.com/softistx/alxia/commit/c481504fea70fb4cda4fe1bb2124dfe0781eff76) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useSectionSave` and `useRowSave` (`/fetcher`) and `sectionAction` (`/errors`): save one section of a read-only record, or one row of a list, in place through the route's action. The action answers `{ ok: true, intent }` or the refusal (field errors, `stale`, status); the headless hook posts the values as JSON with the `intent`, ignores another section's answer, sets and focuses field refusals, returns a stale `notice` with a reload (revalidate, then refill the form) and resets the form from the record on success. The stale check and the field mapping are the app's parameters. Fixes [#651](https://github.com/softistx/alxia/issues/651).

### Patch Changes

- [#654](https://github.com/softistx/alxia/pull/654) [`5159dc9`](https://github.com/softistx/alxia/commit/5159dc9b87da520108b64941dbdd70953a21ed2c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: one recipe for security headers. `pageHeaders` in `configure` for the pages, `secureHeaders` without a policy and without cache headers in `beforeAll` for the client's files (nosniff, CORP, HSTS); the customising-the-server and CSP nonce guides now agree, and the troubleshooting entry for headers missing on assets gives the fix.

- [#669](https://github.com/softistx/alxia/pull/669) [`f795455`](https://github.com/softistx/alxia/commit/f79545590f963c4c385b6fa709c7faeaf3ab6179) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `react-hook-form` is now an optional peer of `@alxia/react-router`: `SectionForm` (from `/fetcher`) is the shape `useSectionSave` and `useRowSave` take, and a React Hook Form `useForm()` result fits it. An app that uses those hooks with React Hook Form already has it installed; any other app needs nothing new.
- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0
  - @alxia/proxy@0.4.11

## 0.57.0

### Minor Changes

- [#649](https://github.com/softistx/alxia/pull/649) [`17aa5a1`](https://github.com/softistx/alxia/commit/17aa5a1299486c6fae1c1a6db986309e46417bf9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `MediaUploadError` carries `retryAfter`, the seconds the refusal's `Retry-After` header asks to wait (whole seconds or an HTTP date, `undefined` when absent or invalid), so a page can word a 429 wait (softistx/alxia#647).

### Patch Changes

- [#638](https://github.com/softistx/alxia/pull/638) [`826fca6`](https://github.com/softistx/alxia/commit/826fca62b56a1a473514dd1eb7796f24480c0ada) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix the error page of a gated route losing the request's language. When a route's middleware throws, React Router skips every loader and renders the root's error boundary, so the root's `{ language }` loader data was missing and the page came out in the fallback language. `@alxia/react-router/entry` now puts `{ language }` (read from alxia's context, set by `@alxia/language`) in the root's data for the server render, never over a root loader that ran (even one that returned `null`), and `createEntry({ rootData })` gives the root other data. In the browser, `pageLanguage` reads `<html lang>` when it has seen no language yet, so the client keeps the server's language (single-page builds included). Read the root's data with `useMatches()` in `Layout`, since `useRouteLoaderData('root')` is `undefined` there.

## 0.56.0

### Minor Changes

- [#635](https://github.com/softistx/alxia/pull/635) [`fd268b3`](https://github.com/softistx/alxia/commit/fd268b38b8c78775b84c0828b8fb9b6ffb572a5d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/media/client`: `uploadMedia(kind, file, { onProgress, signal, basePath, headers })`, the page's side of the media relay. It sends the raw file with `PUT /media/<kind>` on `XMLHttpRequest`, so `onProgress` gets 0 to 100 while the body goes up; aborting the `signal` cancels the request; it resolves `{ key, contentType, size }` and rejects with a `MediaUploadError` carrying `status`, `code` and a `reason` (`unauthenticated`, `forbidden`, `length_required`, `too_large`, `type_refused`, `rate_limited`, `unavailable`, `timeout`, `failed`, `network`, `invalid_response`, `aborted`). It imports nothing, so it is safe in the client bundle. Fits `onUpload(file, onProgress, signal)` of an upload field.

## 0.55.0

### Minor Changes

- [#630](https://github.com/softistx/alxia/pull/630) [`842644a`](https://github.com/softistx/alxia/commit/842644ae599850ddf57c3140b4c382cf7b2a69fa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/subscription/react`: `useLiveSubscription(document, variables, { keyOf, versionOf, onChange, revalidate })`, the browser side of `createSubscriptionProxy`. It reconnects with a growing wait (1 s to 30 s), stops on a 401 or another 4xx, honours a 429's `retryAfter`, drops events older than the highest version seen per key, reads the page again (debounced) after each reopen, and returns `{ status, retry, revalidate }`. Without `versionOf` and `revalidate` it is a reconnect-only mode for streams that carry the whole state. The rules (`createLiveController`, `classifyEnd`, `backoffDelay`, `createVersions`, `createRevalidateScheduler`) are exported too. New optional peer: `@nxgt/graphql-client` `^0.7.0`.

## 0.54.0

### Minor Changes

- [#625](https://github.com/softistx/alxia/pull/625) [`94e4b0a`](https://github.com/softistx/alxia/commit/94e4b0aa3358a298550d0a81a781caddbde2bd8b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/media`: opt-in hooks for an app that relays media through its BFF. `onRefusal(refusal, request)` words every answer of 400 and above (the proxy's own codes and the API's body and status), `onSuccess` shapes a write's 2xx JSON, `forwardQuery` (names, or `true`) passes the request's query string to the API on reads and writes, and `requireHeaders` refuses a write lacking a header with a 403 `header_required`. Defaults are unchanged. Fixes [#624](https://github.com/softistx/alxia/issues/624).

## 0.53.0

### Minor Changes

- [#621](https://github.com/softistx/alxia/pull/621) [`49beb63`](https://github.com/softistx/alxia/commit/49beb633893b202b3caf778b8704ea4b94fd83bc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/media`: `proxyMediaRead` and `proxyMediaWrite`, the `loader` and `action` of a `/media/*` resource route that relay `@alxia/media`'s routes on the app's own origin. Same-site check, the session's Bearer, an upload's declared length checked against the kind's `maxBytes` before the API is called, both bodies streamed, `Range`, `If-None-Match` and `If-Range` forwarded, the API's status passed through with an allowlist of its headers. A refusal of the proxy's own is `{ error: <code> }`, as the API's. `timeout` (60 000 ms) is the API's deadline to send its headers (504 `unavailable`), and a `PUT` with no `Content-Length` is a 411 `length_required` unless `allowUnsized` is set.

### Patch Changes

- [#618](https://github.com/softistx/alxia/pull/618) [`ec42b49`](https://github.com/softistx/alxia/commit/ec42b4928b4df2a3d13e1da752059512d2785c53) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Roadmap: files relayed through the app's own address are now under way.

## 0.52.0

### Minor Changes

- [#605](https://github.com/softistx/alxia/pull/605) [`344c304`](https://github.com/softistx/alxia/commit/344c304ac06c8166860df4cfd98fe7b211314429) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `sessionCookies` gains `present(request)`: whether the request carries the session cookie at all, readable or not. A guest page that skips `requireViewer` can now clear a malformed session cookie with `destroy()`, where `read` and `token` return `null` for both an absent cookie and an unreadable one.

- [#608](https://github.com/softistx/alxia/pull/608) [`c6e16b5`](https://github.com/softistx/alxia/commit/c6e16b53582e4e8d5d1e7976afeaa041e9559a5c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New subpath `@alxia/react-router/mcp`: `mcpRelay({ api, secret: { header, value }, timeout? })`, a `beforeAll` plugin that serves an API's MCP and OAuth endpoints (`/mcp`, `/oauth/{authorize,token,register,revoke}` and the two `/.well-known` metadata documents) on the app's own origin. The client's Authorization, Origin, method and body go through, its Cookie never does, no session Bearer is added, `X-Forwarded-For` is overwritten with the client address and the shared secret header is set. Bodies are limited to 256 KiB on `/mcp` and 64 KiB on `/oauth/*`. The response keeps its status, streamed body, `WWW-Authenticate` and `Retry-After`, drops `Set-Cookie` and gains a restrictive CSP and `nosniff`. The app installs `@alxia/proxy`, an optional peer of the package that only this subpath imports: `bun add @alxia/proxy`.

## 0.51.0

### Minor Changes

- [#593](https://github.com/softistx/alxia/pull/593) [`adabd9e`](https://github.com/softistx/alxia/commit/adabd9e4709ba4b78631ad6549e4f321ced4feda) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `socialRoutes`: an `error` outcome of `complete` accepts optional `params` (for example `{ minutes: 5, retryAfter: 300 }` from a throttled callback). They are added to the landing redirect beside the error code (`/sign-in?error=<code>&minutes=5&retryAfter=300`, link flows included), so the page can word a wait. Additive: `{ kind: 'error', code }` is unchanged. Fixes [#592](https://github.com/softistx/alxia/issues/592).

- [#591](https://github.com/softistx/alxia/pull/591) [`14e2b98`](https://github.com/softistx/alxia/commit/14e2b986850d12eaf4922be457f58825f7919c3c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The step-up reads a throttled code refusal. `stepUpSteps().confirm` (and `route`) answers `error: 'throttled'` with `retryAfter` (seconds) for a refusal whose `extensions.reason` is `'throttled'` (also read in `params`), beside the existing 429 path, and leaves `attemptsLeft` out of it. **Breaking (0.x minor):** `attemptsLeft: 0` with no `reason` is a spent challenge for every factor, answered `error: 'expired'` (ask for a new code); an app or recovery code with no try left used to answer `invalid` with `locked: true`. `locked` stays in `StepUpConfirmAnswer`, `StepUpState` and `StepUpProps` but is always `false`; the `locked` wording of `stepUpSteps` and the `via` option of `confirm` are no longer read (`@deprecated`). `attemptsLeft === 0` alone is never a timed lockout. `request` also answers `throttled` with `retryAfter` for `extensions.reason === 'throttled'`, beside a 429 and `MAIL_THROTTLED`. Fixes [#589](https://github.com/softistx/alxia/issues/589).

## 0.50.0

### Minor Changes

- [#586](https://github.com/softistx/alxia/pull/586) [`ff7143e`](https://github.com/softistx/alxia/commit/ff7143eb328ab085470a3d9a96ec5d94cbea4037) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `socialRoutes().link` refuses a request whose `Sec-Fetch-Site` is any value but `same-origin` and `none` (`cross-site`, `same-site`…), so a page on another site cannot start a provider link for a signed-in visitor through the `SameSite=Lax` session cookie. The refusal does not call `linkStart`, sets no cookie, and lands on the link landing (the kept `?next`, else `paths.linked`, `/` by default) with `?error=social_cross_site`; a new optional `crossSiteCode` renames the code. With no header (Safari before 16.4, old browsers) the guard cannot tell, so the link goes on and only the `SameSite=Lax` cookie protects it. `start` is unchanged. Fixes [#585](https://github.com/softistx/alxia/issues/585).

## 0.49.0

### Minor Changes

- [#582](https://github.com/softistx/alxia/pull/582) [`6a8d7c6`](https://github.com/softistx/alxia/commit/6a8d7c610efc7a2e9b0bc8146e73886e5a63f56b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `socialRoutes()` can link a provider to a signed-in account. A new optional `linkStart(provider, { request, context, returnTo })` and a `link` loader (`/auth/:provider/link`) start a link flow that records its kind in the flow cookie (`r2.l.<path>.<flow>`; cookies from `start` still read as sign-ins). The one callback serves both flows and `complete` now receives `kind: 'signIn' | 'link'`. A new `{ kind: 'linked', returnTo? }` outcome opens no session and lands on the outcome's `returnTo`, else the kept one when not `/`, else `paths.linked`, with `?social=linked` (`socialParam`); a link `error` follows the same rule with `?error=<code>`, not `/sign-in`. A caller with no session is refused by the app's own `linkStart`.

## 0.48.0

### Minor Changes

- [#579](https://github.com/softistx/alxia/pull/579) [`6bebde2`](https://github.com/softistx/alxia/commit/6bebde2ec2c9a36c0d1e0dcfdd035e31e7dd6414) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `socialRoutes()` keeps the visitor's checked `?next` through the provider round trip and gives it to `complete(input, { request, context, returnTo })`. A `session` or `secondFactor` outcome with no `returnTo` of its own now lands on it instead of `/`, so an API that does not echo the path needs no cookie of the app's own. The path rides in the existing flow cookie (no second cookie; the value is the bare token while `returnTo` is `/`), and flow cookies written by earlier versions are still read. `returnTo` is checked again by `safeNext` on the way out. Drop a wrapper cookie that did this; callers that ignore `returnTo` keep working.

## 0.47.0

### Minor Changes

- [#573](https://github.com/softistx/alxia/pull/573) [`3fdd644`](https://github.com/softistx/alxia/commit/3fdd64418bc2a9c2c2893dedf4c61da13b8b5137) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `socialRoutes` to `@alxia/react-router/session`: the `start` and `callback` loaders of a social sign-in for a BFF, over the app's own `socialSignInStart` and `socialSignInComplete` calls, with an HttpOnly flow cookie and the session, second-factor or error landing.

## 0.46.0

### Minor Changes

- [#564](https://github.com/softistx/alxia/pull/564) [`71d2458`](https://github.com/softistx/alxia/commit/71d2458a4bb7f45accf46d50cfb03dd6419023e1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peers @softistx/janus 0.38
  
  BREAKING CHANGE: `@alxia/janus` now peers `@softistx/janus` `>=0.38.1 <0.39.0` (0.38 adds social sign-in, new error codes and events; a `switch` over `JanusErrorCode` or `UserEventType` must handle the new members), and `@alxia/react-router` is built against 0.38.1.

- [#561](https://github.com/softistx/alxia/pull/561) [`c2ee865`](https://github.com/softistx/alxia/commit/c2ee865aaa2f5f82f742f8de6c35388daa3bae9b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peers @softistx/janus (renamed from @nxgt/janus, private GitHub Packages)
  
  BREAKING CHANGE: install `@softistx/janus` ^0.38.1 in place of `@nxgt/janus`, with a token that reads the private `@softistx` scope on GitHub Packages.

## 0.45.0

### Minor Changes

- [#558](https://github.com/softistx/alxia/pull/558) [`96117fd`](https://github.com/softistx/alxia/commit/96117fd3899c63f853bafff747f0524186b8c4e3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `oauthGrants` infers the type of the scope keys from the `scopes` table: `GrantScopeInfo<K>`, `GrantScope<K>`, `GrantsOptions`, `GrantsRoute` and `ListedGrant` take a type parameter `K extends string` (default `string`), so a listed scope's `key` is `K | undefined` (`'read' | 'write' | undefined` for a table written with literal keys) and an app no longer casts it to index its own wording. Callers without a literal table keep `string`. Fixes [#557](https://github.com/softistx/alxia/issues/557).

## 0.44.0

### Minor Changes

- [#553](https://github.com/softistx/alxia/pull/553) [`f85521c`](https://github.com/softistx/alxia/commit/f85521c22f24cd931159527e60103ed307d2d1fc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useRevalidateOnFocus({ minHiddenMs, enabled })` to `@alxia/react-router/fetcher`: revalidates the route's loaders once when the page becomes visible or the window regains focus after being away for at least `minHiddenMs` (30 s by default), with no timer. A revalidation in flight is not doubled. Fixes [#552](https://github.com/softistx/alxia/issues/552).

## 0.43.0

### Minor Changes

- [#550](https://github.com/softistx/alxia/pull/550) [`7d93ba9`](https://github.com/softistx/alxia/commit/7d93ba9a23f7a83bbe716e553608d3f88572ebbd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `oauthGrants` to `@alxia/react-router/oauth`: the server side of an account's connected apps. `list(ctx)` answers the grants newest first with their scopes mapped through the app's table, and `revoke(ctx, id)` answers `revoked`, `already-revoked` or `step-up`. Fixes [#548](https://github.com/softistx/alxia/issues/548).

### Patch Changes

- [#549](https://github.com/softistx/alxia/pull/549) [`befe81a`](https://github.com/softistx/alxia/commit/befe81ad62cc0c5fac45b3310e85f3472199da0b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document the `headers` export the consent route needs for its `Cache-Control: no-store` to reach the page's HTML, and a troubleshooting entry for a consent page that lacks it. Fixes [#547](https://github.com/softistx/alxia/issues/547).

## 0.42.0

### Minor Changes

- [#542](https://github.com/softistx/alxia/pull/542) [`95186aa`](https://github.com/softistx/alxia/commit/95186aa10ceff121798ba6c831548e0aeb951daa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/oauth` and `/oauth/react`: the consent screen of an OAuth server over the GraphQL of `@nxgt/janus-oauth/graphql`. `oauthConsent({ json, errors, viewer, caller, find, approve, deny })` returns a route's `loader` (the viewer and the pending request, `no-store`, a 404 for an unknown one, a guest sent to sign in by `viewer`) and `action` (the posted JSON decision, answering `{ ok: true, redirectTo }` with an http(s) callback only, or `stepUp` / `expired` / a worded `error`); `consentShouldRevalidate`, `requestIdOf` and `followableRedirect` come with it. `useConsent(requestId, { request, confirm, go?, action? })` posts the decision, replays it after the shared step-up (`useStepUpReplay`), follows the callback with a hard navigation and holds `pending` until the page is left. The GraphQL calls are passed in as functions, so no client is imported. `/oauth` imports `react-router`; `/oauth/react` imports `react` and `react-router`. Additive.

## 0.41.0

### Minor Changes

- [#538](https://github.com/softistx/alxia/pull/538) [`ebe043b`](https://github.com/softistx/alxia/commit/ebe043b45737948f62f0a6969689704af4360927) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useVisibleInterval(callback, ms, { enabled?, runOnVisible? }?)` and `useVisibleRevalidation(ms, { enabled? }?)` to `@alxia/react-router/fetcher`: a callback, or a revalidation of the route's loaders, runs every `ms` only while the page is visible, and at once when a hidden page comes back after more than `ms`. Fixes [#537](https://github.com/softistx/alxia/issues/537).

## 0.40.0

### Minor Changes

- [#535](https://github.com/softistx/alxia/pull/535) [`f143142`](https://github.com/softistx/alxia/commit/f143142198a54fef51d2dadbf002330a3a53d1b3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add a delay-only global bucket to `createSignInThrottle`: with `globalMode: 'delay'` and `maxDelayMs` (3 000 by default), `wait(key)` answers per key only and the new `globalDelay()` gives a delay in milliseconds that grows with the failures past `globalMax`, capped at `maxDelayMs`. Refusing every key stays the default ([#534](https://github.com/softistx/alxia/issues/534)).

## 0.39.0

### Minor Changes

- [#528](https://github.com/softistx/alxia/pull/528) [`7976524`](https://github.com/softistx/alxia/commit/797652488bc434e4a3165e0e9eafc390adb680d3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `createSignInThrottle` to `@alxia/react-router/session`: a per-process failed-attempt throttle for a password sign-in (`wait`, `fail`, `clear` per key within a window, a bounded number of keys, a global bucket that delays rather than locks, and `verify`, which holds password hashing to a small concurrency and refuses past a short queue) ([#526](https://github.com/softistx/alxia/issues/526)).

## 0.38.0

### Minor Changes

- [#523](https://github.com/softistx/alxia/pull/523) [`af6ac11`](https://github.com/softistx/alxia/commit/af6ac11d7831436d827a388d46417c9cd80023a4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useFetcherPromise` to `@alxia/react-router/fetcher`: `run(submit)` returns a Promise settled by the fetcher's next new answer, rejected with an `Error` when your `refusal(answer)` returns a message, for a confirm dialog that stays open on a refusal ([#522](https://github.com/softistx/alxia/issues/522)).

## 0.37.0

### Minor Changes

- [#519](https://github.com/softistx/alxia/pull/519) [`44e9bfb`](https://github.com/softistx/alxia/commit/44e9bfb05d002a6f81fcef2d2b75c968a69c6226) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `problemError`, `ProblemError` and `isProblemErrorLike` to `@alxia/react-router/errors`: the typed error of a REST API's RFC 9457 problem reply (`status`, `title`, `detail`, built from `{ status, data }`, `Error <status>` on a non-problem body), recognised by `routeError` and `apiCallFailure` like a GraphQL refusal.

- [#520](https://github.com/softistx/alxia/pull/520) [`68d229a`](https://github.com/softistx/alxia/commit/68d229a73599fedae51901d58425e9efb8991866) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add a `sameSite` option (`'lax'` by default, `'strict'`, `'none'`) to `sessionCookies` and `serializeCookie`, and `signedSession` to `@alxia/react-router/session`: a signed, stateless session cookie (HMAC-SHA256 over the expiry and a nonce) for one local operator with no Janus ([#518](https://github.com/softistx/alxia/issues/518)).

## 0.36.1

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.36.0

### Minor Changes

- [#512](https://github.com/softistx/alxia/pull/512) [`a8eafa2`](https://github.com/softistx/alxia/commit/a8eafa246e3d6d0838d078b93ddb5d76d75561e5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `apiErrors.formRefusal(error, language, fieldOf)` answers a fetcher form's refusal as `{ error, fieldErrors, status }`, each field issue under the form field `fieldOf` names, `error` empty when every issue found its field. `useFormRefusal(result)`, from `@alxia/react-router/fetcher`, returns the `FormErrors` of a fetcher result that carries field errors.

## 0.35.0

### Minor Changes

- [#506](https://github.com/softistx/alxia/pull/506) [`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `createServer({ health })` declares a liveness probe ahead of every middleware, the client's files and the pages: `health: '/health'` or `health: { path?, check?, timeout? }`. It is `@alxia/core`'s `health({ format: 'text', ready: false })`: `GET` answers `200` `ok` (`text/plain`), or `503` `unavailable` when the optional async `check` returns `false`, throws or outlasts `timeout` (1 000 ms); `undefined` counts as healthy. Always `cache-control: no-store`, no session, no cookie, no render. Requires `@alxia/core` with the new `format`, `ready` and `live` options.

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.34.0

### Minor Changes

- [#447](https://github.com/softistx/alxia/pull/447) [`0b390cf`](https://github.com/softistx/alxia/commit/0b390cf49e162a27d6970bb7ec455e38af2bb1fa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `stepUpSteps` now asks `wording(error, language)` for a refusal whose code is in `codes.challengeOver` (an unknown or expired challenge) before falling back to `spent`, so an app can show the API's own words for a challenge that is gone and keep `spent` for the tries running out. Apps that pass no `wording`, or one that returns `undefined` there, behave as before. Behaviour change: an app whose `wording` already returns a string for these codes (the default `STEP_UP_OVER` list, or its own `codes.challengeOver`) now shows that text instead of `spent`; return `undefined` for them to keep `spent`.

## 0.33.0

### Minor Changes

- [#444](https://github.com/softistx/alxia/pull/444) [`e3c8298`](https://github.com/softistx/alxia/commit/e3c829879033525943c32e8b7fffa616c4a60f6b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `stepUpSteps` takes the sign-in shape it reads: `options.signIn` is typed `StepUpSignIn` (`errors`, `json`, `attemptsLeft`, and `signInRedirect` for `onSignedOut: 'sign-in'`) instead of a full `SignInFlow`, so an app with a hand-written sign-in needs no `as unknown as SignInFlow` cast. A `signInFlow(...)` still fits. `onSignedOut: 'sign-in'` without `signInRedirect` throws a `TypeError` when `stepUpSteps` is called. `StepUpSignIn` is exported.

## 0.32.1

### Patch Changes

- [#441](https://github.com/softistx/alxia/pull/441) [`583b0a4`](https://github.com/softistx/alxia/commit/583b0a4d9765461a895f6110d36b05adb7272af3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useDebouncedFetcher` stays `loading` (stale) from the end of the pause until the route has answered for the current value. It no longer reports the previous answer as `done` and not stale for one render, which re-enabled stale results for a frame.

## 0.32.0

### Minor Changes

- [#438](https://github.com/softistx/alxia/pull/438) [`6747a0f`](https://github.com/softistx/alxia/commit/6747a0fcd4b1495a88dc08978b0ae91d9f040c80) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useDebouncedFetcher` to `@alxia/react-router/fetcher`: a resource route loaded through a fetcher for what is typed, after a pause and from a minimum length, with the previous answer kept (`stale`, filtered by an optional `keep`) until the new one lands, and a stable `retry`. `/fetcher` now imports `react-router` as well as `react`.

## 0.31.1

### Patch Changes

- [#432](https://github.com/softistx/alxia/pull/432) [`0bd0675`](https://github.com/softistx/alxia/commit/0bd0675d3a09cb34edb67035d5f8ee1e44f60e8a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `FetcherResultOptions.reword` is typed `(error: ApiErrorLike) => string | undefined` and is called for an API's own refusal only, no longer for an API it cannot reach or another failure that `fetcherResult` words. A callback typed `(error: unknown)` still compiles.

## 0.31.0

### Minor Changes

- [#429](https://github.com/softistx/alxia/pull/429) [`573cf21`](https://github.com/softistx/alxia/commit/573cf218f42b0ce5d56aba17f99382c0a994a90a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `apiErrors.fetcherResult(language, about, run, options?)` takes `reword(error)` in its last argument (`FetcherResultOptions`, exported from `@alxia/react-router/errors`, which extends `RouteErrorOptions`): it receives the caught API error and returns the message to answer, or `undefined` to keep the worded one. The status stays the refusal's.

## 0.30.0

### Minor Changes

- [#423](https://github.com/softistx/alxia/pull/423) [`468cd5d`](https://github.com/softistx/alxia/commit/468cd5d81fdee4dc745cfa28a85c26071e1d366a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/fetcher` with `useFetcherAnswer(fetcher, onAnswer?)`: calls `onAnswer` once per answer a fetcher gives while idle, ignoring the data it already held at mount (a keyed fetcher outlives its page), reads the handler from a ref, and returns the latest answer handed over.

## 0.29.0

### Minor Changes

- [#418](https://github.com/softistx/alxia/pull/418) [`a7f95ef`](https://github.com/softistx/alxia/commit/a7f95effb830b8457554b5c0fb793d4f95a48a14) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `stepUpSteps({ onSignedOut: 'sign-in' })`: `route` now owns a signed-out user. An `UNAUTHENTICATED` answer (`codes.unauthenticated`) redirects from either step, and a bare 401 only from `request`, to sign-in with `next` from a same-site `Referer` (else the route's own path), while a wrong code stays a refusal and a second-factor-required answer is never a redirect.

## 0.28.2

### Patch Changes

- [#415](https://github.com/softistx/alxia/pull/415) [`ed17a6b`](https://github.com/softistx/alxia/commit/ed17a6bf0e015ddba15d9e17bd32cff9abcb9350) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useStepUpReplay`'s `confirmedNotice` now clears as soon as `action` becomes another value (the user posted a new action), instead of lingering until that action's answer or `cancel()`. Behaviour change, on by default: a host that passes the same `action` reference for different posts must pass a new object for each. Documented that a `replay()` that posts nothing leaves the dialog confirming, so the host must call `cancel()`.

## 0.28.1

### Patch Changes

- [#412](https://github.com/softistx/alxia/pull/412) [`3c5f877`](https://github.com/softistx/alxia/commit/3c5f87798b62632f0cd411c030af3f60bd770938) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `dialogPropsOf` and `useStepUpReplay`'s `dialogProps` keep `via` in every phase once a challenge was granted (`code`, `expired`, `failed`, `confirmed`), not only in `code`, so a dialog can tell a mailed code from an authenticator-app code to offer "send a new code" or "retry".

## 0.28.0

### Minor Changes

- [#410](https://github.com/softistx/alxia/pull/410) [`146ba2b`](https://github.com/softistx/alxia/commit/146ba2b4779781145d3f32df67c6de2f07d8a0e8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `useStepUpReplay` and `useStepUp` to `@alxia/react-router/session/react`: open a step-up dialog when an action's answer carries `stepUp`, post the `request-step-up` and `confirm-step-up` intents through the host's own typed `post`s, and send the refused action again once the session is confirmed (not when it carries a one-time code the step-up just spent: `confirmedNotice` then says to type a new one). `stepUpSteps` gains `route(run, { request, language })`, the whole action of one resource route any page can post the step-up intents to.

### Patch Changes

- [#406](https://github.com/softistx/alxia/pull/406) [`fa09b42`](https://github.com/softistx/alxia/commit/fa09b428690e74b3d3416aa08ec09e8ea5aa71ce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Correct the subscription proxy docs: Bun's default `idleTimeout` (10 s) is shorter than the 15 s heartbeat, so set `listen: { idleTimeout: 30 }`.
- Updated dependencies [[`fa09b42`](https://github.com/softistx/alxia/commit/fa09b428690e74b3d3416aa08ec09e8ea5aa71ce)]:
  - @alxia/core@0.17.1

## 0.27.0

### Minor Changes

- [#403](https://github.com/softistx/alxia/pull/403) [`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The production server serves the client build compressed. `react-router build` writes `.br` and `.gz` copies beside every compressible file of `build/client` (1 kB and over; `alxia({ precompress: false })` writes none, `precompress: { minSize }` moves the threshold), and the server sends the copy a browser accepts, with `Content-Encoding`, `Vary: Accept-Encoding` and the same `Cache-Control`, for `assets/` and for the files at the top of the build alike. `createServer({ precompressed: false })` and `reactRouter(app, { precompressed: false })` serve the files as they are.

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.26.0

### Minor Changes

- [#398](https://github.com/softistx/alxia/pull/398) [`67632b9`](https://github.com/softistx/alxia/commit/67632b99ea13e39cf789b5956acc1292b408e1a8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New subpath `@alxia/react-router/link`: `RouterLink` and `RouterLinkProps`, React Router's `Link` as the link component of a UI library that hands an `href` and spreads anchor props (a `LinkComponentProvider`). It takes `href` (or `to`) and passes `className`, `children`, `ref` and every other prop on; imports `react` and `react-router` alone. Additive.

## 0.25.0

### Minor Changes

- [#395](https://github.com/softistx/alxia/pull/395) [`17dc44f`](https://github.com/softistx/alxia/commit/17dc44f01559220ee04372f251d6e8fd8fbdfbcb) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `/session`: the second factor is optional. `sessionCookies` takes no `challenge` (and returns `SessionCookies<false>`, with no `challengeOf`, `commitChallenge` or `destroyChallenge` on the type), and `signInFlow` takes no `attemptsLeft` (and returns `SignInFlow<L, C, false>`, with no `attemptsLeft`, `codeRefusal`, `readCodeInput` or `codeStep`). Without one, a `secondFactor` answer lands nowhere (`landing` returns `null`) and no challenge cookie is set or cleared. The two go together: a cookies set with a challenge and no `attemptsLeft` is a compile error, and `signInFlow` throws a TypeError when only one is given. `sessionCookies` with `challenge: string | undefined` returns `SessionCookies<boolean>`, which `signInFlow` does not take until it is narrowed. New types: `SessionCookiesWithoutChallengeOptions`, `SignInFlowWithoutSecondFactorOptions`, `SecondFactorSteps`, `ChallengeCookies`, `NoChallengeCookies`, `SessionCookiesBase`, `SignInFlowBase`. An app with a second factor is unchanged. Additive.

## 0.24.1

### Patch Changes

- [#393](https://github.com/softistx/alxia/pull/393) [`86cea04`](https://github.com/softistx/alxia/commit/86cea0443db43d63275a882b86f18792d33ba978) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The default API-code pattern (`API_CODE`, used by `createApiErrors` and `apiCodeResolver` when no `isApiCode` is given) accepts a camelCase module, such as `userProfiles.errors.slug-taken`. Before, such a code fell back to the generic refusal. A module must still start with a lowercase letter.

## 0.24.0

### Minor Changes

- [#391](https://github.com/softistx/alxia/pull/391) [`7b42bc2`](https://github.com/softistx/alxia/commit/7b42bc2cebac0b3ba4ae8316a25d89f02a827faa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/lists` exports the loader half of `usePagedRows`: `orFailed(after, run)`, `FAILED` (`{ failed: true }`), `isFailedPage` and `FailedPage`. With no `after` an error is rethrown; with an `after` it answers `FAILED`, so the rows stay with a retry, except a 3xx `Response`, which is rethrown. Additive.

- [#388](https://github.com/softistx/alxia/pull/388) [`8734d1f`](https://github.com/softistx/alxia/commit/8734d1f4705a7a86485fc89584221c0142cd3c66) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useSearchChange` (`/lists`) accepts, besides its record of changes, a whole `URLSearchParams` that replaces the search or an updater `(prev) => URLSearchParams`, with the same `replace` and `preventScrollReset` behaviour. `resetKeys` applies to the record form only. Additive.

## 0.23.0

### Minor Changes

- [#385](https://github.com/softistx/alxia/pull/385) [`f762f39`](https://github.com/softistx/alxia/commit/f762f39b4dacba9d490d3c7f96f3fd636fb730b1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `createSubscriptionProxy`'s `headers` function now receives the route's loader or action arguments as a second argument, `headers(request, { request, context, params })`, so a BFF can send the trusted client address from its context (`X-Forwarded-For` from `context ? alxiaOf(context).ip : null`, the argument annotated `SubscriptionArgs<Readonly<RouterContextProvider>>`) and the language its session chose, instead of copying a header the browser could forge. `createSubscriptionProxy<Context>`, `SubscriptionProxy<Context>` and the new `SubscriptionArgs` type carry the context's type. A `(request) => headers` function, a record and `Headers` keep working, a `headers` function that throws is a 500 with fixed text, and the context never reaches the browser or the API.

## 0.22.0

### Minor Changes

- [#383](https://github.com/softistx/alxia/pull/383) [`4d864fe`](https://github.com/softistx/alxia/commit/4d864feac30fc87ca76e563af56d3c408fcc253b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `authLinks`' `codes.mailThrottled` accepts a list of codes as well as one: each listed 429 code exposes its `retryAfter` to the page, so an API that throttles per address and per e-mail gets a countdown on both. The single code keeps working.

## 0.21.0

### Minor Changes

- [#381](https://github.com/softistx/alxia/pull/381) [`1d2afb3`](https://github.com/softistx/alxia/commit/1d2afb36226339d3a933316b6b8dd371af486b70) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/errors` exports `retryAfterOf(error)`, the seconds a 429 asks to wait, so a page can show a countdown on its own rate-limited forms instead of copying the helper.

## 0.20.0

### Minor Changes

- [#379](https://github.com/softistx/alxia/pull/379) [`87f8392`](https://github.com/softistx/alxia/commit/87f8392f513a222d946cb075fa8b786164eb8269) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/lists`: the hooks of a list screen whose state is the URL. `useSearchChange({ resetKeys? })` returns `(changes) => void` that sets or deletes search parameters and drops the cursor (`after` by default), replacing the history entry and keeping the scroll position. `useSameRouteLoading()` is `true` while another search of the current pathname is loading. `usePagedRows(firstPage, rowsOf, { cursorParam?, nextOf? })` returns `{ rows, next, loading, error, loadMore }`: it appends the pages the same route answers to `?after=<next>` through `useFetcher`, starts over when the loader gives a new first page, and keeps the rows and sets `error` when a page fails. It imports `react` and `react-router` only. Additive.

## 0.19.0

### Minor Changes

- [#375](https://github.com/softistx/alxia/pull/375) [`911af23`](https://github.com/softistx/alxia/commit/911af232f664413ca196ac5245cf936181018cc4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@alxia/react-router/subscription`: `createSubscriptionProxy({ endpoint, allow, getToken, headers?, origin?, heartbeatMs? })`, a resource route's `loader` (GET) and `action` (POST) that expose GraphQL subscriptions to the browser of a BFF over SSE (graphql-sse's distinct connections mode). `allow` maps an operation name to the document the server sends for it: the client names an operation and sends variables, and its own `query` and `extensions` are ignored. Both methods refuse a cross-site request and a POST that is not JSON, the bearer comes from the session (401 without one), requests are size-limited, a heartbeat keeps the stream open, the relay is pulled and capped, the browser leaving aborts the upstream request, and an upstream 429 is passed on with `retryAfter`. It imports nothing and adds no peer. Additive.

## 0.18.0

### Minor Changes

- [#359](https://github.com/softistx/alxia/pull/359) [`9ce17b0`](https://github.com/softistx/alxia/commit/9ce17b0c76880c637620a6226631ca2dd25353e3) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `useLinkParam(name, { live: true })` follows the URL instead of reading the parameter once, so a parameter that a redirect or a link adds to the same mounted route (`?state=linked` after a mail-link action) is seen. Without `drop` it returns the parameter of the current location. With `drop` the value is kept after the address bar loses it, until a location carries a new one, and each new location is dropped again. Additive: the default stays a single read of the first render. `LinkParamOptions` gains `live?: boolean`.

## 0.17.0

### Minor Changes

- [#356](https://github.com/softistx/alxia/pull/356) [`06b1e19`](https://github.com/softistx/alxia/commit/06b1e192d59265927b03e3fd5ad5270d2d6ecb3c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New subpath `@alxia/react-router/session/react`: the page's hooks around the session flows, which apps each wrote their own copy of. `useSignOut({ action?, before? })` posts the JSON sign-out and returns `{ signOut, busy }` (a failing `before` never keeps the user signed in); `useLinkParam(name, { drop? })` reads a mail link's query parameter once and can remove it from the address bar with `history.replaceState`; `useCodeField(schema, refusal)` is a one-code field (TOTP or recovery) over any synchronous Standard Schema that clears the refused code and refocuses on each new refusal, and `useOnRefusal(refusal, handler)` is the form-library-agnostic core under it, for react-hook-form and the like. Additive: `react` and `react-router` are already peers, and no form library is added.

## 0.16.0

### Minor Changes

- [#354](https://github.com/softistx/alxia/pull/354) [`ca84d7a`](https://github.com/softistx/alxia/commit/ca84d7a0745a10e7d46cbbe4917db966b548e99a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `stepUpSteps` maps a rate limit to `error: 'throttled'`: `request` answers it for any 429 (not only the `MAIL_THROTTLED` code), and `confirm` answers it too, with `retryAfter` in seconds when the API says. `StepUpConfirmAnswer` gains an optional `retryAfter`, and `stepUpReducer` keeps the challenge, the tries and the code form on a throttled code and holds `retryAfter` (`stepUpProps` already passes it on), so `@nxgt/material`'s `VerificationCode` and `StepUpDialog` make Resend wait without locking. Additive types: nothing existing changes shape. Behaviour: a 429 that used to answer `failed` (`request`) or `invalid` / `failed` (`confirm`, even under the wrong-code code) now answers `throttled`; a consumer that branches on those for a 429 must handle `throttled`. The second-factor kind is already `'code' | 'recovery'`.

### Patch Changes

- [#352](https://github.com/softistx/alxia/pull/352) [`998efb2`](https://github.com/softistx/alxia/commit/998efb2d5171a7561d500d696f7c20b9be737055) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `stepUpSteps` takes a `signInFlow` typed with a caller context (`signInFlow<Lang, Caller>`) without a cast: `StepUpStepsOptions` gains a second type parameter `C`, `undefined` by default, so a flow with no context is unchanged. Fixes [#351](https://github.com/softistx/alxia/issues/351).

## 0.15.1

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.15.0

### Minor Changes

- [#341](https://github.com/softistx/alxia/pull/341) [`192bbe2`](https://github.com/softistx/alxia/commit/192bbe2ed14dbab3bfd0b275d5cc039ed3b8f3c6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `signInFlow`'s `revoke` can now receive the caller's context, such as the visitor's resolved address and language, which a bare `Request` cannot carry. `revoke(token, request, context)` gets it as a third argument, and `signOut`, `revokeSession`, `landReplacing`, `signInStep` and `authLinks`' `landByLink` and `afterReset` take an optional `context` to pass along (for example `{ context: alxiaOf(context) }`). Annotate the `revoke` parameter and the type is inferred for every step. Without a context, `revoke` receives `undefined`, and a two-parameter callback keeps working.

## 0.14.0

### Minor Changes

- [#330](https://github.com/softistx/alxia/pull/330) [`86c3907`](https://github.com/softistx/alxia/commit/86c39074682268b6b3c7d31ab9d343a772209f1e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/session` and `/session/model`: the session of an app that is the backend of its own pages (a BFF) over a GraphQL API that signs users in with `@nxgt/janus`, with the token in an HttpOnly cookie. They speak janus's words (`signedIn`, `secondFactor`, `CODE_INVALID`, `via: 'email' | 'secondFactor'`) without importing it, and add no peer. See the new session guide.
  
  - `/session/model` imports nothing, so it is safe in a component as well as a loader: `safeNext` and `signInPath` (a redirect after sign-in that stays on the site; its `path` option must be a path of this site), `secondFactorPath`, `SIGN_IN_PATHS`, `TOTP_CODE`, `SecondFactorKind`, and the step-up's answers and state (`stepUpReducer`, `stepUpProps`). The state carries the refusal's `message` and a throttle's `retryAfter` until the next step; `StepUpProps` carries `retryAfter` (the dialog words its own texts, so not `message`); `StepUpError` is `'invalid' | 'expired' | 'failed' | 'throttled'`.
  - `/session` imports `react-router` and `/errors`' files, nothing else:
    - Every step that signs in, out, spends or mails runs one guard first (`signInStep`, `readCodeInput`, `landReplacing`, `revokeSession`, `linkArgs`, `spendToken`, `landByLink`, `afterReset`, `requestLink`, `stepUp.request`, `stepUp.confirm`), and `signIn.guard(request)` is the same check for an app's own POST step. `signInFlow` throws a `TypeError` for a `json` that did not come from `jsonActions()`: a native form post goes back to its page, and a JSON post from another site is a 403 (the Origin and Sec-Fetch-Site rule of `readJson`, headers only), before anything is read, spent, revoked or mailed.
    - Every per-request step takes `(…, { request, language, … })`: `signInStep`, `landByLink`, `requestLink(run, { request, language })`, `spendToken(run, { request, language, path, states, fields? })`, `stepUp.request(run, { request, language })` and `stepUp.confirm(run, { request, language, via? })`. `stepUpSteps({ signIn, spent, locked?, wording?, codes? })` reads `errors`, `json` and `attemptsLeft` from the flow.
    - `sessionCookies` names, writes, reads and removes the session and the second-factor challenge cookies (`__Host-` and `__Secure-` when `secure`; `names` gives them as sent), in the bytes an app that wrote its own cookies already sends, so live sessions survive adopting it; `serializeCookie`, `readCookie` and `secondsUntil` are exported for the cookies of your own.
    - `signInFlow` is where a sign-in lands (`landing`, `landReplacing`, which revokes the session the browser held), `signInStep` (an API refusal as the form's message, an unreachable API as a 503), the second factor (`readCodeInput`, `codeStep`, `codeRefusal` with the tries left), `viewer` and `requireViewer`, and `signOut` (JSON and same-origin only; it clears the challenge cookie too). It exposes `cookies`, `errors`, `json`, `attemptsLeft`, `unavailable(language)`, `clear()` and `guard(request)`.
    - `stepUpSteps` is the step-up's two steps for a route action: `request` (a challenge and how it is confirmed; a throttled mail is `error: 'throttled'` with `retryAfter` in seconds when the API gives them) and `confirm` (`invalid` with `attemptsLeft`, `expired`, `failed`; with no try left a mailed code is `expired` and an app or recovery code is `locked`), plus `isStepUpRequired` and the `codes` option (`invalidCode`, `challengeOver`, `stepUpRequired`, `mailThrottled`). The challenge stays in the fetcher's answer, never in a URL or the loader's data.
    - `authLinks({ signIn, codes?, wording?, start?, resetDone?, invalidState? })` is the server side of the pages a mail's link opens (a magic link, a password reset, an invitation), over the flow's cookies, errors and json: `linkArgs`, `spendToken`, `answerOf`, `landByLink`, `afterReset` (it clears the session, the challenge and the flow's cookies), `requestLink` (a wait is a 429 with `throttled: true` and `retryAfter`), `statePath` and `ended`; `TOKEN_PAGE_HEADERS` (`Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`) is for the token pages. The mail throttle is `codes.mailThrottled` (`AuthLinksCodes`), and `wording` words every refusal of `requestLink` that is not a field's, as the step-up's does.
    - `INVALID_CODE`, `CHALLENGE_OVER`, `MAIL_THROTTLED`, `STEP_UP_REQUIRED` and `STEP_UP_OVER` are exported, so an app can extend a list of codes.
    - Every optional input accepts `undefined` (`exactOptionalPropertyTypes`).
  - `/errors` gains `attemptsLeftOf(error)`, the tries a refused code leaves (`extensions.attemptsLeft`, else `params.attemptsLeft`). `readJson`, `requireJsonPost` and `readInput` behave as before.

## 0.13.0

### Minor Changes

- [#328](https://github.com/softistx/alxia/pull/328) [`0984939`](https://github.com/softistx/alxia/commit/09849396f63f6234ba54aa3f0fbcfe0f98975456) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `createApiErrors` takes an optional `reword(text, error, { code, values, language })` to word a whole family of codes once, such as adding a suffix to every `*.errors.referenced` refusal. It runs on the final text of an API error, whether the catalogue, the API's message or `byCode` produced it, receives the merged values the catalogue formats with, and returns the text to show or `undefined` to keep it. It does not apply to `refused`, `unavailable` or the entries of `extensions.fields`. Without it nothing changes.

## 0.12.1

### Patch Changes

- [#321](https://github.com/softistx/alxia/pull/321) [`1496765`](https://github.com/softistx/alxia/commit/149676531f6260a45ab23dec74fcb53b5e29f44a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fix the `/document` guide, the README and the `react-router` template: the root passes `<Links nonce={useNonce()} />`. React Router's `<Links>` does not suppress the hydration warning for its development critical-CSS `<style nonce>`, so without the prop React reports a `nonce` mismatch; `<Scripts>` and `<ScrollRestoration>` need nothing. Troubleshooting has an entry for the warning.

## 0.12.0

### Minor Changes

- [#299](https://github.com/softistx/alxia/pull/299) [`6d5d031`](https://github.com/softistx/alxia/commit/6d5d0313b46a34da52370d3d21955c526a52b52c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/document`: the page's CSP nonce and inline boot scripts, for a root route. `DocumentNonce` provides the response's nonce to the server render, and `useNonce()` reads it there and, in the browser, the one the document's scripts carry, so hydration finds the attribute the server rendered. `InlineScript({ code, nonce? })` renders an inline `<script>` with that nonce (a theme's boot script, placed first in `<head>`, runs before the first paint), and `CspNonceMeta()` renders `<meta property="csp-nonce">`. `react` is its only import, an optional peer already.
  
  Add `@alxia/react-router/entry`: `entry.server.tsx` for an app on Bun, server only. `export { handleRequest as default, streamTimeout } from '@alxia/react-router/entry'` streams the shell, waits for the whole page for a bot (`isbot`) and in SPA mode, answers HEAD with no body, aborts the render after `streamTimeout + 1 000` ms (the timer is cleared when the body ends or is cancelled), and gives the router the response's nonce (`nonceOf` by default) and `DocumentNonce`. `createEntry({ streamTimeout, nonce, isBot, onError })` changes any of them. It renders with `renderToReadableStream`: no `@react-router/node`, no `node:stream`. `react-dom` and `isbot` are new optional peers. `alxia()` inlines `/entry` and `/document`, so they share the app's `react-router`: in dev it aliases both to themselves (Vite then skips its early externalisation of them), and in builds it bundles them even when the package is listed in `ssr.external`. `alxiaContext` and its "missing" sentinel are one pair per process whichever copy of the module asks. A throwing `isBot` or a rejected `allReady` cancels the render.
  
  Add to `/document` the page's language: `createPageLanguage({ languages, fallback })` returns `pageLanguage`, `metaLanguage`, `chooseLanguage` and `useChosenLanguage` for `<html lang>`, a route's `meta` and a language menu (the browser remembers the last language and the picked one wins there, the server remembers nothing), and `textDirection(language)` gives `'ltr'` or `'rtl'` for `<html dir>` from a fixed list of right-to-left base languages. Still only `react` imported.
  
  `InlineScript` throws a `TypeError` when its code holds `</script` or `<!--`, which end or confuse the element whatever the nonce: escape them in a string (the code holds `<\/script`, written `"<\\/script"` in source). `isbot` is needed only when no `isBot` option is given (it is imported on the first bot check), `createEntry` returns an `Entry` (exported), `streamTimeout` is typed `number`, and a client that leaves before the shell, or while a bot waits for the whole page, stops the render. Every optional prop and option accepts `undefined` (`exactOptionalPropertyTypes`). `useNonce()` reads the document's nonce from the `<head>` first. `/document`'s nonce context, like `alxiaContext`, is one per process under a versioned key. With `/entry`, `<ServerRouter>` gives `<Links>`, `<Scripts>` and `<ScrollRestoration>` the nonce, so their `nonce` props are optional.

## 0.11.0

### Minor Changes

- [#281](https://github.com/softistx/alxia/pull/281) [`cc24760`](https://github.com/softistx/alxia/commit/cc2476017cdc09b29b4319f49f276f09bd55139a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/errors`, the code with no UI that words an API's refusals for the page. It declares the shape of a GraphQL API's refusal structurally, so the subpath needs no `@nxgt/graphql-client` at runtime and never imports `@alxia/core`; its only runtime import is `react-router`, and `react` (an optional peer) is imported for types only.
  
  - **The API's error.** `ApiErrorLike` (with `ApiErrorEntryLike`, `ApiErrorExtensionsLike`, `ApiFieldErrorLike`), `isApiErrorLike` (like the client's `isApiError`, plus a numeric `status`; it holds across two copies of the client) and `waitMinutes` (the minutes of a throttle's wait). `REQUEST_ID_HEADER` and `requestIdOf(response)` give the id an API echoes on a response, `nextOf(url)` the page a request is for (the `next` that carries it back after sign-in; it never starts with two slashes, but an app still validates `next` before redirecting), and `FormErrors` what a form action answers when the API refused the input.
  - **The API's words.** `createApiMessages({ format })` holds the API's message catalogue as an instance, where the app injects its ICU formatter (a `DATE` argument is a calendar day in every time zone). `apiCodeResolver(messages, { translate, language })` is the `{ translate, codeOf }` a form's `useCodeResolver` takes: it words a refinement's API code as the API does and never shows the code. `ApiMessagesProvider` fills the store in the browser from the root's data and writes nothing during a server render.
  - **A refusal, worded.** `createApiErrors({ messages, unavailable })` returns `apiErrorMessage`, `fieldErrors`, `translateCode`, `unavailableMessage` and `apiRefusal` (an `ApiRefusal`, `{ message, status }`), with `refused` for the generic refusal of an error with no API code, `byCode` for the codes an app words itself and `isApiCode` for what counts as an API code (`<module>.errors.<slug>` by default).
  - **Answering with it.** `routeError(error, { statuses? })` is what a loader throws for the API's error: a 401, 403, 404 or 503 `ApiError`, or such a `Response` carrying an `x-request-id`, becomes a route error of that status with its `code`, `message` and `requestId`, and any other `ApiError` with an id becomes a 500 carrying it. `errorRequestId(error)` is the support reference an error page shows. On `createApiErrors`'s result, `fetcherResult(language, about, run, route?)` is a fetcher's action (`{ ok: true }` with the value, or `{ ok: false, error }`), `fetcherRefusal(error, language, route?)` its refusal, and `submitForm(language, run, fieldOf, route?)` a form's action, the refusal placed under the form's fields as a `FormErrors`; `route` is the `RouteErrorOptions` of the `routeError` they throw through.
  - **JSON actions.** `jsonActions({ origin? })` returns `readJson(request)` (JSON only, and only from this site: 403 `Cross-site request refused`, 415 `Expected a JSON body`, 400 `Malformed JSON body`; `origin` is a string or a getter, for an app behind a TLS-terminating proxy), `requireJsonPost(request)` (a native post goes back to its page) and `readInput(request, schema)` (the body's `input` through a Standard Schema, whose async validation is awaited; 400 `The form sent an input the API would refuse`). `useJsonFetcher(key?, action?)` is the fetcher that posts that JSON (`{ fetcher, post(body, to?), busy }`, with `JsonBody`). The Standard Schema v1 types are declared in the subpath (`StandardSchemaV1`, type only).
  - **A fresh catalogue.** `createErrorCatalogue({ messages, languages, read, versions, ttlMs, clientCodes, retryMs?, firstReadWaitMs?, log? })` returns `fresh(language, now?)`, `freshAll(now?)`, `warm()`, `clientMessages()`, `reset()`, `heldVersion(language)` and `settled()`. A language with no catalogue yet is awaited for at most `firstReadWaitMs` (1500 ms), read once however many requests ask, and retried `retryMs` (5000 ms) after a failure; a held one is served as it is and its version is checked in the background once per `ttlMs` (a number or a getter), re-reading only the languages whose version moved. The root's middleware awaits `freshAll()`, its loader returns `clientMessages()` and `server.ts` calls `warm()`. An empty `languages` throws a `TypeError`, and a `ttlMs` that throws or is not a finite number of at least 0 is logged and `retryMs` is used.
  - **A failed call.** `apiCallFailure(error, { api, operation?, requestId?, signal?, passedThrough?, log? })` returns what a loader or an action throws and logs it with the request id: an `ApiError` as it is (with `requestId`), a `Response` of its own status for a 401, 403 or 404 without a GraphQL body, a 503 `Response` with no body for an unreachable, slow, garbled or aborted API (the reason is in the log), and any other error as it is. Its log lines are prefixed by the app's `api`, and a `log` that throws never replaces the outcome. It recognises `@nxgt/graphql-client`'s `ApiStatusError` and `ApiUnavailableError` by `name` rather than `instanceof`, and a `passedThrough` status that cannot carry a body (101, 204, 205, 304) is answered with an empty one. `operationName(document)` names the operation for the log, over a structural `{ definitions }` so `graphql` is not imported. The call itself, its headers and its caller stay the app's.

## 0.10.0

### Minor Changes

- [#283](https://github.com/softistx/alxia/pull/283) [`cbd08e3`](https://github.com/softistx/alxia/commit/cbd08e391093319fc86fdf847e798f2389006566) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/pwa/worker`, the service worker on Workbox: `startWorker({ contract, caching?, assets?, static?, navigationPreload?, precache? })` registers the precache route, `NetworkOnly` for a page load (the precached offline page answers when the network fails), `CacheFirst` for hashed bundles and `StaleWhileRevalidate` for other static files, both storing only what `isStorable` accepts, sweeps the contract's obsolete caches on `activate` and applies `SKIP_WAITING`. The six `workbox-*` packages (`core`, `expiration`, `navigation-preload`, `precaching`, `routing`, `strategies`, `^7`) are optional peers and the subpath's only package imports; it does nothing when imported, uses no worker global (so it compiles under the app's DOM `tsconfig`), and reads the precache list from `globalThis.__ALXIA_PRECACHE__`, which a build defines, or from `options.precache`.
  
  Add `@alxia/react-router/pwa/build`, `buildWorker({ file, root?, client?, contract?, offline?, precacheAssets?, minify? })`: after `react-router build` it bundles the worker (Workbox included) with `Bun.build` into `build/client/service-worker.js`, with the precache list defined in: the offline page revisioned by its content, every route's code from React Router's browser manifest, and the `precacheAssets` files. It runs on Bun, imports only Node's built-ins and reads Bun's global inside the function.
  
  Make `alxia()` build the worker: when `app/service-worker.ts` exists, `react-router build` writes `build/client/service-worker.js` after the client build (a `buildApp` hook ordered after React Router's builder), so an app has no script to add. `alxia({ worker })` names another file, passes `buildWorker()`'s options (`file`, `contract`, `offline`, `precacheAssets`, `minify`) or turns it off with `false`; it needs Bun. An app with its own worker build drops that script and its `sw/` tsconfig.

## 0.9.0

### Minor Changes

- [#272](https://github.com/softistx/alxia/pull/272) [`cd045b4`](https://github.com/softistx/alxia/commit/cd045b49456472ffd82ce934e2ea1f727af3a2c2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@alxia/react-router/pwa`, the code with no UI an installable app shares and that imports nothing: `defineWorkerContract` (the worker's cache names from a required `cachePrefix`, `obsoleteCaches`, `clearableCaches`), `cachingFor` and `isStorable` (which requests a service worker caches and which responses it may store, with `never`, `immutable` and `contract` options), `parseBrowserManifest`, `precacheList` and `assetPrecache` (the precache list read from a build), and `clearAppCaches(contract)`; `defineWorkerContract` checks `cacheVersion` and owns a cache by the shape of its name, `<prefix>-<kind>-<version>`, so a retired kind is still swept; and the page's side: `registerServiceWorker`, `createUpdateNotice` (the update notice's store, with no React and no singleton), and the web app manifest (`webAppManifest`, `manifestHref`, `manifestLanguage`, `MANIFEST_PATH`, `MANIFEST_HEADERS`).
  
  Add `@alxia/react-router/pwa/react`, the page's hooks, whose only package import is `react` (an optional peer, `^19`): `useOnline`, `useServiceWorker({ enabled })` (the app passes `enabled`, such as `import.meta.env.PROD`; the package never reads it) and `useUpdateNotice`, with `updateNotice`, the page's one store; `useServiceWorker` reads its options when its effect runs and registers no cleanup.
  
  Add `@alxia/react-router/pwa/server`, whose only package import is `@alxia/core`: `noCache`, the middleware that serves the worker's script with `Cache-Control: no-cache` and the worker's policy (declare it with `createServer({ beforeAll })`, before the client's files), `revalidated(response, policy?)` and `WORKER_POLICY`.
  
  The package's guide moved from `docs/guide.md` to `docs/guide/`, one page per topic, and `docs/guide.md` keeps the old section anchors that links use, each pointing to its new page.

## 0.8.1

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.8.0

### Minor Changes

- [#229](https://github.com/softistx/alxia/pull/229) [`5970afd`](https://github.com/softistx/alxia/commit/5970afd4c99bf048297077f1ae7ce36590c18a7e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Under `react-router dev` and `vite preview`, a loader's or an action's `alxiaOf(context).server` (core's `ctx.server`) is now the `Bun.Server` the plugin relays the app's sockets to, on a loopback port, rather than `undefined`: an action's `server.publish(topic, data)` reaches the app's WebSocket subscribers in dev as from the build. Its `url` is that loopback port's, and `requestIP` and `timeout` know nothing of a request Vite took, so `ctx.ip` stays `undefined` there as before.
  
  Add `context.alxia`, the shorthand for `alxiaOf(context)`: the package augments React Router's `RouterContextProvider` with a read-only `alxia`, typed by its `Register` (core's, then `BaseContext`, with none). It is a getter that reads `alxiaContext`, so it is set exactly when that key is, and on a provider no catch-all filled it throws `alxiaOf`'s error. It is typed with `LoaderFunctionArgs` and `ActionFunctionArgs` from `react-router`; with the generated `Route.LoaderArgs` it works at runtime but `tsc` reports TS2339, because react-router's `./internal` types point at a second declaration of the class, so `withAlxia` or `alxiaOf(context)` is the form there. `AlxiaContextOf<App>` names what `alxiaOf<App>(context)` returns.
  
  Add `withAlxia(fn)`: a loader, an action or a middleware given `alxia`, the alxia context, beside React Router's arguments, typed by `Register` (or the server `AlxiaArgs<typeof server>` names) even under the generated `Route.LoaderArgs`: `export const loader = withAlxia(({ alxia, params }: Route.LoaderArgs & AlxiaArgs) => …)`. It returns a function of React Router's arguments alone, with `fn`'s return type, so the page's `loaderData` and `actionData` are still inferred; a middleware's `next` is passed on, and outside alxia it throws `alxiaOf`'s error. New types `AlxiaArgs<App>` and `ProviderLike`.

### Patch Changes

- [#231](https://github.com/softistx/alxia/pull/231) [`02421e6`](https://github.com/softistx/alxia/commit/02421e678997db30d65abda5579a361aa5116ab2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The upgrading guide and the roadmap name 0.14.2 and 0.8.0.
- Updated dependencies [[`5970afd`](https://github.com/softistx/alxia/commit/5970afd4c99bf048297077f1ae7ce36590c18a7e), [`02421e6`](https://github.com/softistx/alxia/commit/02421e678997db30d65abda5579a361aa5116ab2)]:
  - @alxia/core@0.14.2

## 0.7.5

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.7.4

### Patch Changes

- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.7.3

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.7.2

### Patch Changes

- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0

## 0.7.1

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b)]:
  - @alxia/core@0.10.0

## 0.7.0

### Minor Changes

- [#190](https://github.com/softistx/alxia/pull/190) [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Hand React Router its request at `originalUrl(ctx)`: behind a proxy the app trusts (`alxia({ proxy: trustProxy(…) })`), `request.url` in a loader or an action is the scheme and host the client asked for. `createServer({ proxy })` passes the option to the app it makes.

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0

## 0.6.3

### Patch Changes

- [#181](https://github.com/softistx/alxia/pull/181) [`f76d073`](https://github.com/softistx/alxia/commit/f76d0738fe3d715ebd1aa15c3f9f7bf7327062b4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: update link to openapi prefix guide after docs restructure.
- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.6.2

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.6.1

### Patch Changes

- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0

## 0.6.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: `reactRouter()`, `FreshApp` and `InvalidRegister` are typed by `Alxia<Ctx, Prefix>`, without the removed `Shortcuts` parameter; the docs show the single middleware form.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `start` prints `@alxia/core`'s route table in dev, and `alxia listening on <url>` otherwise; `listen: { onListen }` is given the core's `ListenInfo` and wins over the `onListen(server)` option.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The app `createServer()` makes is in dev in React Router's `development` mode alone: a production build answers a 500 without its stack, and prints no route table, whatever `NODE_ENV` says.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `start` relies on `@alxia/core`'s `listen` for `SIGINT` and `SIGTERM` rather than on handlers of its own: the same order as 0.1.2 — the handlers in place before `onListen` — with core's graceful shutdown: the requests in flight drain within `shutdownTimeout`, readiness turns 503, the `onStop` hooks run, and the process exits 0, or 1 when a hook throws.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/core@0.5.0

## 0.5.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `alxiaOf(context)` with no type argument reads the base `@alxia/core`'s `Register` names when this package's `Register` names no server; this package's still wins when both are declared. `RegisteredOf<R, Core>` takes that fallback as its second parameter, by default core's `RegisteredBase`.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the current forms throughout (`plugin(app)`, middlewares rather than the deprecated hooks), the exact compiler messages, a group's middlewares running on the requests under its prefix, and `settle` no longer swallowing an error.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples give the package middlewares to `use` — `app.use(logger())`, `app.use(bearer({ jwt }))` — the request hooks being deprecated. `alxiaOf(context)` types `route` as the catch-all's `string`, `BaseContext.route` being `string | undefined` now.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs no longer name the `@alxia/openapi` that wrote a document from an app, which is retired: alxia is OpenAPI spec first, and `@alxia/openapi` is now the package that checks an app's routes against the operations generated from the document (`matchesSpec`). `isReactRouterRoute` is documented for `matchesSpec`'s `exclude`. `@alxia/core`'s upgrading guide covers the move.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Typed against `@alxia/core`'s `Alxia<Ctx, Prefix, Shortcuts>`, which has no route table any more: `session()`, `secureHeaders({ nonce: true })`, `contextStorage()`, `graphql()`, `reactRouter()` and `FreshApp` drop its `Routes` argument. `@alxia/graphql` no longer exports `GraphQLRoutes`, the route table entry of its endpoint.

- [#128](https://github.com/softistx/alxia/pull/128) [`fed8a44`](https://github.com/softistx/alxia/commit/fed8a44f6c97380d2cbca42eab1e77d05e60e08d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The README and guide start a new app with `bun create @alxia my-app --template react-router`, which writes the official template with alxia already set up; adding alxia to an existing app follows.
- Updated dependencies [[`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd)]:
  - @alxia/core@0.4.0

## 0.4.0

### Minor Changes

- [#115](https://github.com/softistx/alxia/pull/115) [`5da0f5e`](https://github.com/softistx/alxia/commit/5da0f5e1e5c715c12aa1d789c370b73d229b5147) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `react-router build` now bundles every package into `build/server/index.js`, React, React Router and alxia included: the `ssr` environment gets `resolve.noExternal: true` in the build, never in dev. `build/` runs on Bun with no `node_modules`, so a Docker image's final stage copies it alone. What the app sets wins: `ssr.external: ['sharp']` keeps those packages external, and `ssr.external: true` keeps every package external, as before.

## 0.3.0

### Minor Changes

- [#112](https://github.com/softistx/alxia/pull/112) [`c808d83`](https://github.com/softistx/alxia/commit/c808d836381bbcfb6a05b921483bfb088a1eb909) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `alxia()` now builds the server for Bun, with nothing to configure. In Vite's `ssr` environment, under `react-router dev` and `react-router build`, it adds the `bun` export condition to `resolve.conditions` and `resolve.externalConditions`, so a package that exports a `bun` variant is bundled, and loaded in dev, as that variant; adds `bun` and `bun:*` to `resolve.builtins`, so Bun's own modules stay imports of `build/server/index.js` whichever runtime runs Vite; and sets `build.target` to `esnext`. What the app sets is kept: its own conditions and builtins are merged with these, and a `build.target` it set, at the top level or on the environment, wins. An app that sets `ssr.target: 'webworker'` itself gets none of this. The guide has a Built for Bun section, and Deploying a multi-stage `Dockerfile` on `oven/bun:1`.

## 0.2.0

### Minor Changes

- [#101](https://github.com/softistx/alxia/pull/101) [`27aa8a7`](https://github.com/softistx/alxia/commit/27aa8a744941e10c7ca2600653a3bb67129b3ee8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `nonceOf(loadContext)` reads the request's CSP nonce in `entry.server.tsx`: the `nonce` that `@alxia/secure-headers`' `nonce: true`, or a `derive` of the app's own, put on the context, or `undefined`. Passed to `<ServerRouter nonce>` and React's renderer, it lands on every script the page renders. Neither package depends on the other.

### Patch Changes

- Updated dependencies [[`56ffcb9`](https://github.com/softistx/alxia/commit/56ffcb93a5155568ec002ab6fee332369bac3f30), [`a01ebed`](https://github.com/softistx/alxia/commit/a01ebed5745c5f863193f54bea8172abf51df85b), [`c9d43b7`](https://github.com/softistx/alxia/commit/c9d43b78f5ea9137e9ba56621e7ad89095621cff), [`f9a0ae7`](https://github.com/softistx/alxia/commit/f9a0ae7de698a63a94bb4aa4dfc2af33303827f2), [`8beb606`](https://github.com/softistx/alxia/commit/8beb606f81aa02bbdd068a674fa13385c4e52183)]:
  - @alxia/core@0.3.0

## 0.1.2

### Patch Changes

- [#91](https://github.com/softistx/alxia/pull/91) [`f5ac506`](https://github.com/softistx/alxia/commit/f5ac5061ab624351ae5987842e7f3cb57c868ad9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `start` now calls `onListen`, or prints `alxia listening on …`, only after its `SIGINT` and `SIGTERM` handlers are in place. Before, a supervisor that sent `SIGTERM` as soon as it read that line could kill the process (exit 143) before any `onStop` hook ran.
- Updated dependencies [[`69c815c`](https://github.com/softistx/alxia/commit/69c815c17ed26067b39ca5c731c48396f4da6377)]:
  - @alxia/core@0.2.2

## 0.1.1

### Patch Changes

- Updated dependencies [[`d0eaf4a`](https://github.com/softistx/alxia/commit/d0eaf4a21354ae86f5ec6959cb06e796e750d086), [`26ea5c1`](https://github.com/softistx/alxia/commit/26ea5c1e985ac7fcb819b10fc4d847f7b55f9709), [`eab8ca4`](https://github.com/softistx/alxia/commit/eab8ca4eff8ab407abe3801d15e4f5c6df23a735)]:
  - @alxia/core@0.2.0

## 0.1.0

### Minor Changes

- [`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce) The first release of alxia: a zero-dependency, type-safe HTTP framework for Bun, its typed client, its OpenAPI document, its Zod and GraphQL Yoga integrations, its plugins, and its adapters to the nxgt suite: telemetry, Redis and janus.

### Patch Changes

- Updated dependencies [[`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce)]:
  - @alxia/core@0.1.0
