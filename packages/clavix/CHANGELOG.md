# @softistx/alxia-clavix

> Released as `@alxia/clavix` up to 0.1.7; `@softistx/alxia-clavix` from 0.2.0.

## 0.16.1

### Patch Changes

- [#1247](https://github.com/softistx/alxia/pull/1247) [`b75b63f`](https://github.com/softistx/alxia/commit/b75b63f7d130096fb80cde70725cff31babc6876) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The machine client and `tokenSource` report a token endpoint answering 408 or 429, or the OAuth error `temporarily_unavailable` or `slow_down`, as `retryable`, so that a queue no longer drops the job. `reason` (`token_refused`), `code`, `status` and `retryAfterMs` are unchanged, and the other refusals stay final.

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1
  - @softistx/alxia-jwt@0.11.2

## 0.16.0

### Minor Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixWebhooks` takes a `user.emailChanged` handler: the user's `sub` and the event time, verified, deduplicated and serialised per user like the other events. The delivery carries ids only; read the new address and `emailVerified` with `clavixMachine`'s `user({ id })`.

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0
  - @softistx/alxia-jwt@0.11.1

## 0.15.0

### Minor Changes

- [#1152](https://github.com/softistx/alxia/pull/1152) [`fa4d52c`](https://github.com/softistx/alxia/commit/fa4d52cff991c20bc34bfb388316953ddb9690c4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixResource({ requireDpop: true })` accepts DPoP-bound access tokens only: a token with no `cnf.jkt` is a 401 `dpop_binding_required` (a new `DpopReason`) with a `WWW-Authenticate: DPoP` challenge, before `viewerOf`, and `streamViewer` answers `null` for it. Refused `Bearer` tokens are then challenged with `DPoP`. A request without `Authorization` stays anonymous. Off by default: nothing changes without it.

## 0.14.1

### Patch Changes

- [#1144](https://github.com/softistx/alxia/pull/1144) [`ae418e5`](https://github.com/softistx/alxia/commit/ae418e58020cf13769f2025316f966a5b0896d34) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Peer ranges widen to the newest releases: `@softistx/janus-webhooks` 0.19 (clavix), `@softistx/image` 0.7 (media) and `@softistx/material` 4 (react-router's `/clavix/react`, optional), each next to the versions already accepted. `@softistx/alxia-create`'s templates move to Biome 2.6, `@softistx/graxia` 0.20, `@softistx/graxia-graphiql` 0.5 and `@softistx/openapi-codegen` 0.13.1, and its `PEER_RANGES` takes the material range.

## 0.14.0

### Minor Changes

- [#1106](https://github.com/softistx/alxia/pull/1106) [`68ceae2`](https://github.com/softistx/alxia/commit/68ceae25d31c8961b2f8ef1ce8d148c4a1640e3f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixResource` accepts machine tokens: `scope` takes a string or a list (any-of: the token must carry at least one, the 403 challenge names them all), and `ClavixPrincipal` has `kind: 'user' | 'machine'`, `'machine'` when `sub` equals `client_id` as Clavix sets it on a `client_credentials` token. A DPoP-bound machine token is verified like a user's; the guide documents it.

## 0.13.0

### Minor Changes

- [#1103](https://github.com/softistx/alxia/pull/1103) [`9825450`](https://github.com/softistx/alxia/commit/9825450b30a052ce994eb77f7d2568b09a36484f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `@softistx/alxia-clavix/machine` exports `tokenSource` (and its `Token`, `TokenSource` and `TokenSourceOptions` types): the cached, single-flight `client_credentials` token for any audience and scope, with the secret given or read from a file. With `dpop: true` the `/token` request carries a DPoP proof, the bound token is sent as `DPoP` with a proof per request through the new `send(url, init)`, and a `use_dpop_nonce` challenge is answered once, so a target API can require DPoP from machine callers.

## 0.12.0

### Minor Changes

- [#1098](https://github.com/softistx/alxia/pull/1098) [`35a2f3b`](https://github.com/softistx/alxia/commit/35a2f3b21b3cb0b7619022eff18c9d8eb0d73d14) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `pictureVersionOf(pictureUrl)` to `@softistx/alxia-clavix/picture`: a synchronous, dependency-free hash (32-bit FNV-1a, 1 to 10 decimal digits) of the identity provider's picture URL, `null` when there is no picture, to pass as the version of `accountPictureUrl`.

## 0.11.0

### Minor Changes

- [#1096](https://github.com/softistx/alxia/pull/1096) [`a7a82ce`](https://github.com/softistx/alxia/commit/a7a82ce2ff1a9c7cbd5c300f2f76a800907d8344) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixPictureHandler`'s `authorize` now receives the route's context as a third argument, `authorize(request, accountId, context)`, typed through a `Ctx` generic (`clavixPictureHandler<Ctx>`, `ClavixPictureOptions<Ctx>`, `ClavixPictureHandler<Ctx>`). `clavixPictureRoute` passes its context and requires `Ctx` of the app that mounts it, so an `authorize` can read the viewer an earlier middleware resolved. A callback that reads only the request keeps working, and a handler called by hand takes the context as an optional third argument while `Ctx` is `unknown`.

## 0.10.0

### Minor Changes

- [#1091](https://github.com/softistx/alxia/pull/1091) [`81ab2d6`](https://github.com/softistx/alxia/commit/81ab2d604620004f4852c33264531202f027f7fe) Thanks [@SteveGT96](https://github.com/SteveGT96)! - One shared Clavix account-picture route, `GET /media/accounts/:accountId/picture?v=<pictureVersion>`, in two halves. `@softistx/alxia-clavix/picture` adds `clavixPictureHandler({ machine, issuer, authorize })` and `clavixPictureRoute`: the picture is read through the machine client, fetched from the issuer's origin only (no redirect elsewhere), capped in size, checked to be a raster image, and streamed with an `ETag`, a 304 and an immutable private cache; no picture is a 404 and an unreachable Clavix a 503. `@softistx/alxia-react-router/media` adds `accountPictureRelay({ upstream, hasSession, signedOut, signRequest })`, the BFF loader (same-site only, id and version checked first, signed upstream request, streamed answer), and `/media/client` adds `accountPictureUrl(accountId, pictureVersion)`.

## 0.9.3

### Patch Changes

- [#1085](https://github.com/softistx/alxia/pull/1085) [`6dd9b87`](https://github.com/softistx/alxia/commit/6dd9b87fb6ff7fcc07e731110277a38feb67e9a9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - docs: name and photo are read-only in the app

## 0.9.2

### Patch Changes

- [#1083](https://github.com/softistx/alxia/pull/1083) [`ec7590b`](https://github.com/softistx/alxia/commit/ec7590bf8f317a35a0d2624af7d135d92d83127f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - docs: read the Clavix profile live

## 0.9.1

### Patch Changes

- [#1081](https://github.com/softistx/alxia/pull/1081) [`0de9702`](https://github.com/softistx/alxia/commit/0de970267471fc32db3f6e57bc79e5f8e125171f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixEnv()` and `clavixEnvShape()` no longer refuse an empty or whitespace-only `CLAVIX_WEBHOOK_SECRET_FILE`: it counts as unset (`webhookSecretFile` is `undefined`, webhooks off) and logs one warning naming the variable and the path, never the content. An API that mounts an empty placeholder before its webhook is provisioned no longer crash-loops at start-up. A missing file, a directory or a loose mode are still refused, and the client and machine secret files stay strict.

## 0.9.0

### Minor Changes

- [#1078](https://github.com/softistx/alxia/pull/1078) [`a3f8e8a`](https://github.com/softistx/alxia/commit/a3f8e8aa8f0e725a72a206a53c5fabfb4dad25f4) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The machine client's `user()` (and `createUser`, `disableUser`, `enableUser`) now returns the profile: `givenName`, `familyName`, `locale` and `picture` (an absolute URL or `null`) on `ClavixTenantUser`. The webhook receiver types `user.profileUpdated` (its changed field names in `event.fields`), `user.avatarChanged` and `user.avatarRemoved`, so an app can refresh its copy of the profile when it changes. These events are not status events: `order` ignores them. The docs gain a recipe for keeping the app's copy current and serving the picture through the app's own `/media` route.

## 0.8.0

### Minor Changes

- [#1053](https://github.com/softistx/alxia/pull/1053) [`51dc817`](https://github.com/softistx/alxia/commit/51dc81764b6530d939838db08f9f75808a25917e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New exported type `ClavixSubject` (`issuer`, `subject`, `scopes`): the principal fields every path provides. A `viewerOf` typed on it is accepted by `clavixResource` without a cast, and can be shared with code that has only a token's claims. `ViewerOf` is unchanged, so an inline `viewerOf` still reads the full `ClavixPrincipal`.

## 0.7.1

### Patch Changes

- [#1051](https://github.com/softistx/alxia/pull/1051) [`b3249df`](https://github.com/softistx/alxia/commit/b3249df12f52a787036cd5c8606c6422b875e7a8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `clavixResource().streamViewer` re-checks the token alone (signature, `iss`, `aud`, `exp`, scope, `viewerOf`) and no longer verifies the DPoP proof again. The HTTP `viewer` guard had already spent the proof's `jti`, so every long-lived stream (a GraphQL subscription over SSE or WebSocket) ended at once. The replay store is not consulted.
  
  A key-bound token (`cnf.jkt`) is accepted only on the very `Request` object the `viewer` guard accepted (in alxia-graphql's `context` factory, `serverContext.request`; over WebSocket the factory's own `request` is a copy), with the token the guard accepted, so a route or socket the guard never saw (excluded by `carries`, declared before `.use(resource.viewer)`) answers `null` instead of taking a stolen token without proof. An unbound token is unaffected.

## 0.7.0

### Minor Changes

- [#1046](https://github.com/softistx/alxia/pull/1046) [`526d309`](https://github.com/softistx/alxia/commit/526d309b601081af20006569d64fd68b0976c106) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The machine client reads a user and enables one again. `user({ id } | { email })` answers the tenant user, or `null` when there is none; `enableUser(id)` mirrors `disableUser`. The token request still asks for `clavix:users` by default; the new `scope` option adds the read (`scope: CLAVIX_MACHINE_SCOPE` once the client holds `clavix:users.read`). `CLAVIX_USERS_READ_SCOPE` and `CLAVIX_MACHINE_SCOPE` are exported.

## 0.6.0

### Minor Changes

- [#1035](https://github.com/softistx/alxia/pull/1035) [`36bdaf8`](https://github.com/softistx/alxia/commit/36bdaf8da65f898fe798144d54e41a36eed3853c) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Webhook receiver follow-ups. With `order`, a `user.disabled` or `user.enabled` without a valid `timestamp` is a 400. `secretFile` is read on the first request, not at construction: a 503 with `retry-after` while it is missing, empty or a directory, a 500 when it is unsafe or malformed (an inline `secret` is still checked at construction). A handled `user.deleted` is recorded as terminal in the `StatusOrderStore` with `setAt(sub, DELETED_AT)` (new export), so a late status event is skipped; the port is unchanged, so a custom store that keeps the later instant needs nothing. New optional `unlinked(event)` hook, called on a `user.deleted` whose `sub` `resolve` answered `null` for. Behaviour change: a `secretFile` problem no longer throws at construction.

## 0.5.0

### Minor Changes

- [#1032](https://github.com/softistx/alxia/pull/1032) [`d4c93f1`](https://github.com/softistx/alxia/commit/d4c93f1b326f904e0810ef7fcde016ffecef4531) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `@softistx/alxia-clavix/webhooks`, a Standard Webhooks receiver for Clavix user events (`user.deleted`, `user.disabled`, `user.enabled`): signature check with one or two `whsec_` secrets, a bounded body, delivery de-duplication behind a `DedupeStore` port with owned leases, an optional `StatusOrderStore` that skips a stale `user.disabled` or `user.enabled`, secrets validated at construction, and the rule that a `sub` which is only a linked, non-primary identity is skipped. Add `@softistx/alxia-clavix/machine`, a `client_credentials` client of Clavix's machine users API (invite, create, import, disable, delete, and `ensureUserByEmail`, an import of one row), built with `clavixMachine.fromEnv`, with DPoP-bound tokens, a cached token and typed `ClavixMachineError`s. `@softistx/janus-webhooks` becomes an optional peer, needed by `/webhooks` only.

## 0.4.1

### Patch Changes

- [#1030](https://github.com/softistx/alxia/pull/1030) [`e09a7e9`](https://github.com/softistx/alxia/commit/e09a7e9dcbcb8a4ed45e0c2a0df38714b3b4f077) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Documentation and JSDoc follow-ups of `clavixResource()`: the principal and scope guide, the wiring guide, a troubleshooting entry and the `ClavixPrincipal` and resource option comments now say what a refused token, proof or scope answers.

## 0.4.0

### Minor Changes

- [#1028](https://github.com/softistx/alxia/pull/1028) [`365d787`](https://github.com/softistx/alxia/commit/365d7872e1de272faecc16dbaaffac845d16c114) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Wire Clavix as an API's identity provider in a few lines. `clavixResource({ issuer, audience, origin, replay, viewerOf })` builds the warmed verifier with DPoP proofs checked against a shared replay store (`redisDpopReplayStore` from `@softistx/alxia-redis`), a `viewer` middleware that gives every route its app viewer (a 401 for a refused token, proof or inactive account, a 403 for a missing scope, a 503 when the issuer, the replay store or the viewer's own read cannot answer), a `streamViewer` for long-lived streams (a key-bound token needs its DPoP proof there too) and `ready`; the app only writes `viewerOf(principal)`. The new `@softistx/alxia-clavix/env` subpath adds `clavixEnv()` and `clavixEnvShape()`, which read the `CLAVIX_*` variables eagerly and refuse each wrong or partial one by name (a secret path that is a directory, a missing file, an empty file or a file readable by group or others included: mount it `0400`, `defaultMode: 0400` on Kubernetes or `mode: 0400` on Compose and Swarm). `zod` is an optional peer, needed by that subpath only. New exported types: `ClavixResource`, `ClavixResourceOptions`, `ClavixViewerContext`, `ClavixViewerMiddleware`, `ClavixRefusal`, `ViewerOf`, `ClavixEnv`, `ClavixResourceEnv`, `ClavixEnvIssue`, `ClavixEnvOptions`.

## 0.3.3

### Patch Changes

- [#1012](https://github.com/softistx/alxia/pull/1012) [`aaf9da8`](https://github.com/softistx/alxia/commit/aaf9da894e6bfcfd6ea44155fda14d5f6952c12a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `bearer()` (and `clavix().bearer()`) now answers `503` with `{ "error": "unavailable", "reason": "keys_unavailable" }` instead of `401` when the issuer's signing keys cannot be fetched, with no `WWW-Authenticate`, so a BFF no longer reads it as an expired session. Invalid and expired tokens still answer `401`. `Bearer`'s reply type gains `Reply<503, UnavailableBody | UnavailableProblem>`; `@softistx/alxia-jwt` exports the new types `UnavailableBody` and `UnavailableProblem`, and `@softistx/alxia-clavix` exports `ClavixUnavailableBody` and `ClavixUnavailableProblem`. Fixes [#1011](https://github.com/softistx/alxia/issues/1011).
- Updated dependencies [[`aaf9da8`](https://github.com/softistx/alxia/commit/aaf9da894e6bfcfd6ea44155fda14d5f6952c12a)]:
  - @softistx/alxia-jwt@0.11.0

## 0.3.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1
  - @softistx/alxia-jwt@0.10.2

## 0.3.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0
  - @softistx/alxia-jwt@0.10.1

## 0.3.0

### Minor Changes

- [#991](https://github.com/softistx/alxia/pull/991) [`f9c4455`](https://github.com/softistx/alxia/commit/f9c4455edca76ac726af536158ff95ddf8ee7d57) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Verify the DPoP proof of DPoP-bound access tokens (RFC 9449). `clavix({ dpop: { origin, replay, nonce?, algorithms?, maxAgeSec?, clockSkewSec? } })` (defaults 60 and 5 seconds, both finite) accepts the `DPoP` scheme and checks per call the proof's `typ`, ES256 or EdDSA signature, `htm`, `htu` (the configured public origin, proxy-safe), fresh `iat`, single-use `jti` (a shared `DpopReplayStore` such as `redisDpopReplayStore` in production; `memoryDpopReplayStore` for tests and one instance, capped by `maxEntries`, 10 000 by default), `ath` and key thumbprint equal to `cnf.jkt`. An optional `DPoP-Nonce` (`hmacDpopNonce`, which checks that `ttlMs` is finite and above 0) is challenged with `use_dpop_nonce` and renewed on success near its rotation. Answers carry `WWW-Authenticate: DPoP` challenges with `algs`, and the 401 reasons are `dpop_required`, `dpop_unbound`, `dpop_malformed` (a `cnf` that is not an object, or whose `jkt` is present but not a non-empty string), `dpop_nonce`, `dpop_unsupported` and `dpop_proof_*`.
  
  Behaviour change (migration): an access token with `cnf.jkt` sent as `Bearer` or by cookie is now refused (401 `dpop_required`), and without `dpop` the `DPoP` scheme is refused too (401 `dpop_unsupported`). A deployment that issues DPoP-bound tokens must configure `dpop` before upgrading. It builds on the new `bearer({ extension })` of `@softistx/alxia-jwt` (which also changes how an unparsable `Authorization` header is read: see its release notes). No new dependency (WebCrypto).

### Patch Changes

- Updated dependencies [[`f9c4455`](https://github.com/softistx/alxia/commit/f9c4455edca76ac726af536158ff95ddf8ee7d57)]:
  - @softistx/alxia-jwt@0.10.0

## 0.2.0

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
  - @softistx/alxia-jwt@0.9.0

## 0.1.7

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0
  - @alxia/jwt@0.8.2

## 0.1.6

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0
  - @alxia/jwt@0.8.1

## 0.1.5

### Patch Changes

- Updated dependencies [[`185514a`](https://github.com/softistx/alxia/commit/185514a88807eabdc1c00a05819136221140bb8a)]:
  - @alxia/jwt@0.8.0

## 0.1.4

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0
  - @alxia/jwt@0.7.4

## 0.1.3

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0
  - @alxia/jwt@0.7.3

## 0.1.2

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0
  - @alxia/jwt@0.7.2

## 0.1.1

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0
  - @alxia/jwt@0.7.1

## 0.1.0

### Minor Changes

- [#712](https://github.com/softistx/alxia/pull/712) [`3c5d899`](https://github.com/softistx/alxia/commit/3c5d89992a354e94ad07ee2e3ee4232c7a4f8522) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(clavix): verify the access tokens Clavix issues in an alxia API: `clavix({ domain, issuers, audience, maxIssuers, warm, probation })` allows an issuer by pattern or list and checks the token with its own keys on the RFC 9068 profile (warm issuers are pinned, a new issuer waits in a bounded probation cache until a token from it verifies, so forged-issuer churn evicts no verified tenant); `bearer()` gives a `ClavixPrincipal` as `user`, `requireScope()` answers a 403 `insufficient_scope`, `ready()` backs a readiness check, `tenantOf()` names a tenant ([#673](https://github.com/softistx/alxia/issues/673))

### Patch Changes

- Updated dependencies [[`0274c29`](https://github.com/softistx/alxia/commit/0274c29f55203c40634e777d1fbf3bfc9687381e), [`75bbbe8`](https://github.com/softistx/alxia/commit/75bbbe8b0ca01096ce5838f4dbcc48dbfea1c500)]:
  - @alxia/jwt@0.7.0
