# Roadmap

What `@softistx/alxia-react-router` gives an app, and what is coming. This page is
a direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, is in
[`CHANGELOG.md`](https://github.com/softistx/alxia/blob/develop/packages/react-router/CHANGELOG.md).

## Now

- **Faster navigation.** A link prefetches on intent, and the click reuses the
  data it brought, never across a write. [More](guide/link.md#prefetch-on-intent)

- **`@softistx/alxia-react-router/clavix`: a BFF signing in with Clavix.**
  `clavixRoutes` gives the sign-in, callback and sign-out routes over `/oidc`
  (PAR, DPoP, a resource), provider-only by default, with the sign-in page's
  landing and refusal notices, an internal-origin client and the `/media` and
  `/live` relays. A step-up (`stepUp: { acrValues, prompt? }`, `?step-up=1`) asks
  Clavix for a stronger sign-in. A root `middleware` puts the refreshed session
  cookies on every response, so no route has to. See the [Clavix guide](guide/clavix.md).

- **The client build, served compressed.** `react-router build` writes `.br`
  and `.gz` copies beside the compressible files of `build/client`, and the
  server sends the one a browser accepts, with `Vary: Accept-Encoding` and
  the same cache headers. See [the client's
  files](guide/beside-the-pages.md#compressed).

- **`@softistx/alxia-react-router/session/react`: the page's hooks around the session
  flows.** `useSignOut`, `useLinkParam`, `useLinkFragment` (a mail link's parameter, read once and optionally dropped
  from the address bar, or with `live: true` following the URL) and `useCodeField` /
  `useOnRefusal` (a one-code field that clears and refocuses on each refusal),
  so an app stops carrying its own copies. See the
  [session guide](guide/session.md#the-pages-hooks).

- **`@softistx/alxia-react-router/subscription`: GraphQL subscriptions for the
  browser of a BFF.** `createSubscriptionProxy` gives a resource route's
  `loader` and `action` that relay a subscription over SSE: the server holds
  each allowed document, the bearer comes from the session, the route refuses
  cross-site requests, keeps the stream alive with a heartbeat, aborts the
  upstream with the client and passes a 429 on with `retryAfter`. See the
  [subscriptions guide](guide/subscriptions.md).

- **`@softistx/alxia-react-router/subscription/react`: a subscription kept alive in
  the page.** `useLiveSubscription` reconnects with a growing wait, stops on
  a 401 or another refusal repeating cannot change, honours a 429's
  `retryAfter`, drops events older than the highest version per key and reads
  the page again (debounced) after each reopen, with a reconnect-only mode for
  streams that carry the whole state. See the
  [subscriptions guide](guide/subscriptions.md#keep-it-alive-in-the-page).

- **`@softistx/alxia-react-router/lists`: hooks for lists whose state is the URL.**
  `useSearchChange` (set or delete search parameters and drop the cursor),
  `useSameRouteLoading` (another search of the same page is loading) and
  `usePagedRows` (append the pages a load-more asks of the same loader, start
  over on a new first page, keep the rows when a page fails). See the
  [lists guide](guide/lists.md).

- **`@softistx/alxia-react-router/navigation`: focus and fade on navigation.**
  `useFocusOnNavigate` (focus the page heading after a client `PUSH` or `POP`
  that changed the pathname, not on a reload) and `useRouteTransition` (a
  `transitioning` flag only when the pathname changes). See the
  [navigation guide](guide/navigation.md).

- **`@softistx/alxia-react-router/oidc`: a relying party of an external OpenID Connect
  issuer.** `oidcClient` gives `signIn`, `callback`, `requireOidcUser` and
  `logout`: authorization code with PKCE, state and nonce in a `__Host-`
  challenge cookie, discovery, the id token validated against the issuer's keys
  (`jose`, an optional peer), a sealed token cookie, a single-flight refresh
  and RP-initiated logout, optionally revoking the refresh and access tokens
  at logout (`revokeOnLogout`, RFC 7009). It also pushes the authorization request (`par`,
  RFC 9126) and binds tokens with DPoP (`dpop`, RFC 9449, with the
  `use_dpop_nonce` retry and `user.dpop` for calls to a resource). See the
  [OIDC guide](guide/oidc.md).

- **`@softistx/alxia-react-router/oauth`: the consent screen of an OAuth server.**
  `oauthConsent` gives a route's `loader` and `action` over the three
  janus-oauth GraphQL calls (passed in as functions): the sign-in round trip,
  `no-store`, the expired state, the step-up refusal and a callback address
  that is only followed when it is http(s). `useConsent`
  (`/oauth/react`) posts the decision, replays it after the shared step-up
  and follows the callback. `oauthGrants` gives the account's connected apps:
  the grants newest first with their scopes mapped, and a revoke that answers
  revoked, already revoked or step-up. See the [OAuth guide](guide/oauth.md).

- **`@softistx/alxia-react-router/media`: files relayed through the app's own address.**
  A BFF serves and receives an API's media (images, audio, PDFs) on its own
  origin, streamed both ways, so the page needs no separate media host and no
  extra image source. It builds on `@softistx/alxia-media`, the package that defines
  media kinds and mounts the API's upload and download routes with per-kind
  access rules, byte ranges and cache validators
  ([#600](https://github.com/softistx/alxia/issues/600)).

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-react-router` (it was `@alxia/react-router`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

- **Play-mode detection.** Know on the page and in a loader that the app runs
  inside the installed Android app (a Trusted Web Activity) and not in a
  browser tab, to adapt what the page shows. Not started: it waits for the
  first app that needs it.

## Later

- **A signed device cookie for BFFs.** A cookie the app signs and the
  browser keeps across sessions, so a sign-in can tell a known device from a
  new one.
- **Hreflang alternates** for an app with one URL per language. Today the
  language is negotiated on a single URL, so there is no alternate to link.
- **`service-worker.js` served revalidated with no setup.** Today the app
  adds `noCache` for `SERVICE_WORKER_URL` itself.
- **A check of an offline page's policy.** The offline page declares its
  Content-Security-Policy in a `<meta>`; a check would read the page and
  confirm that each inline script and style is allowed by its hash.
- **`context.alxia` typed under `Route.LoaderArgs`.** Once react-router's
  `./internal` types and its main entry share one `RouterContextProvider`
  declaration, the generated route types see the shorthand too; today
  they use `withAlxia` or `alxiaOf(context)`.
- **`page()` under `react-router dev`.** An HTTP request reaches the app
  through `app.fetch`, so a Bun HTML bundle waits for the build.
- **The logger's duration of a streamed page**, to its last byte rather
  than its first.
- **A React Router `basename`**, the app served under a path.
- **One file**, `bun build --compile`, holding the server and the build.

## Not planned

- **The theme's own boot script.** `InlineScript` renders it with the nonce;
  its text, its storage keys and class names, are the UI library's.
- **React Router 7.** Its loaders' context is a `RouterContextProvider`
  only behind `future.v8_middleware`, and the line is in maintenance.
- **Node or Cloudflare.** alxia is a Bun framework; React Router's own
  adapters serve those runtimes.
- **The pages in the OpenAPI document.** Documents and single-fetch data
  are not something a generated client calls, so `isReactRouterRoute`
  leaves the catch-all out of `matchesSpec`'s check.
- **A runtime dependency.** The package declares none: `@softistx/alxia` and
  `react-router` are peers.
- **A `react-router-serve` of its own.** `bun build/server/index.js` is the
  server; there is no separate command to serve a build.
- **A `reveal folder` target.** react-router-hono-server's `reveal folder`
  writes `app/server/index.ts`. Here the plugin reads `app/server.ts` or
  the file `alxia({ entry })` names, and `reveal` writes that file:
  `alxia({ entry: 'app/server/index.ts' })` gives the folder form.
- **Several runtimes from one plugin.** react-router-hono-server picks Node,
  Bun, Deno or Cloudflare with a `runtime` option; alxia is Bun's.

## Shipped

### Unreleased

- **A limit per copy of a session on refresh and revocation.** `oidcClient` and
  `clavixRoutes` (`sessionLimit`) ask the app's counter before a refresh reaches
  the provider and before a sign-out revokes; a refusal never ends the session.
  See the [OIDC guide](guide/oidc.md#a-limit-per-session).

- **A limit per visitor address on the sign-in routes.** `signInRoute`,
  `callbackRoute` (`limit`) and `clavixRoutes` (`signInLimit`) ask the app's
  counter before any call to the provider. See the
  [OIDC guide](guide/oidc.md#a-limit-per-visitor-address).

- **A refused sign-in step can carry typed fields.** `signInStep`'s `refused`
  may return `{ message, fields }`: tries left, a wait, anything the form
  shows beside the message. See the [session guide](guide/session.md).

- **A resource route's coded refusal in one call.**
  `apiErrors.refusalResponse()` maps an API code to the route's own code and
  status. See the
  [errors guide](guide/errors.md#a-resource-routes-coded-refusal-refusalresponse).

- **A row that deletes itself still hears the answer.** `useFetcherPromise`
  takes `settleOn: 'answer'`, which settles before the loaders revalidate. See
  the [fetcher guide](guide/fetcher.md).

- **`/media`: writes without a session.** `anonymous: true` relays a `PUT` or
  `DELETE` that has no token, for an upload the API authorizes by something
  else. Off by default. See the
  [media guide](guide/media.md#writing-without-a-session).

- **A push subscription made with an older VAPID key is visible on mount.**
  `usePushSubscription()` exposes its `applicationServerKey`, and
  `compareVapidKeys()` says whether it is the server's (`/pwa/react`).
- **Trusted Web Activity: serve the asset links, build the signed Android app.**
  `assetLinks(config)` serves `/.well-known/assetlinks.json` from the package
  name and the SHA-256 fingerprints, validated at start (`/twa`).
  `twaManifest(options)` builds Bubblewrap's `twa-manifest.json` from the web
  app manifest, and `bunx alxia-react-router twa` runs the whole build from a
  small `twa.config.json`: the manifest, Bubblewrap, the signed `.aab` and APK,
  and the key's fingerprint printed for `assetLinks`. The keystore and both
  passwords come from files that only their owner can access (0600 or 0400) and are handed to Bubblewrap in its environment. See
  the [Trusted Web Activity guide](guide/twa.md).

- **`/oidc` helpers: less glue for a BFF.** `oidcFromEnv` (the settings from
  `OIDC_*` variables and secret files, every start-up problem in one error),
  `signInRoute`, `callbackRoute` and `signOutRoute` (the route modules in one
  line, sign-out RP-initiated when the issuer announces `end_session_endpoint`)
  and `dpopFetch` (API calls signed with DPoP, one `use_dpop_nonce` retry, an
  ended token refreshed from the last user, with `oidc.refresh(user)`). See the
  [OIDC guide](guide/oidc.md#less-glue).

- **`useJsonFetcher(...).post` resolves with the answer.** `const answer =
  await post(body)` gives the action's JSON, a refusal included, once the
  fetcher is idle again; `undefined` when the call was replaced, the
  component unmounted or the action answered nothing. `fetcher.data` is
  unchanged.
- **A light worker precache.** `alxia({ worker: { precacheRoutes } })` and
  `buildWorker` precache the app shell by default (`"shell"`: the client
  entry and the root route's CSS), the root route's code (`"root"`), every
  route (`"all"`, about 10 MB for a real app), or the root plus the routes a
  RegExp or predicate keeps. `precacheFiles` adds files such as the manifest
  icons, `maxPrecacheBytes` (4 MiB) fails the build past a cap, and a
  directory is never listed. `injectedPrecache()` is exported from
  `/pwa/worker`. See the [PWA guide](guide/pwa.md#with-buildworker).
- **`useStepUpRunner` in `@alxia/react-router/session/react`.** `run(request)`
  posts a sensitive action and resolves with its outcome or `'cancelled'`;
  the step-up opens and the same request is replayed once confirmed. See the
  [session guide](guide/session.md#usestepuprunner).

- **`@alxia/react-router/help`: the lazy `HelpPanel` and `useGuideRole`.**
  `HelpPanel` loads the flows and the sheet's chunk on the first open, calls
  `onLoadError` once on a failure and lets the next open retry; `useGuideRole`
  and `highestGuideRole` hold the role a guide reader opens on. Both are
  headless. See the [flow docs guide](guide/help.md#the-lazy-panel-helppanel).

- **`HelpPanel` hands data to its sheet.** `sheetProps` is forwarded to the
  lazily loaded sheet and typed by the sheet's own props, so the app needs no
  React context of its own. See
  [passing data to the sheet](guide/help.md#passing-data-to-the-sheet-sheetprops).

- **`@alxia/react-router/api-keys`: a user's API keys.** `apiKeys` lists
  them newest first, creates one with a secret shown once (never cached),
  revokes one (an unknown key counts as revoked) and answers a step-up for
  the page to replay. See the [API keys guide](guide/api-keys.md).

- **A consent request is bound to the browser that opened it.** `mcpRelay`
  sets an httpOnly, `SameSite=Lax` cookie naming the request when
  `/oauth/authorize` redirects to the app's own consent page, and
  `oauthConsent` hands its `caller` the binding (`requireBinding` refuses a
  request another browser opened). See the
  [OAuth guide](guide/oauth.md#bind-the-request-to-the-browser).

- **Bind an OAuth grant to what the user picks.** `oauthConsent` takes
  `choices` (what the picker offers) and `requireBound`, passes the posted
  `bound: { type, id }` to `approve`, and `useConsent`'s `approve(bound)`
  posts it. See the [OAuth guide](guide/oauth.md#binding-the-grant-to-something-the-user-picks).

- **`mcpRelay` reads core's `MCP_RELAY_PATHS`.** The relay, the API's
  `requireProxySecret` and a deploy's rate limits share one list. See the
  [MCP guide](guide/mcp.md#let-the-api-accept-them-from-the-relay-alone).

- **`@alxia/react-router/session`: a mail-link route for `fetch`.**
  `handingOver` answers a request that asks for it (`postLinkArgs` does) with
  a link route's redirects as `{ redirect, replace? }` data, cookies kept, and
  `postLinkRequest` and `postLinkArgs` of `/session/model` return a
  promise-based auth form's refusal, so no app writes the glue. See the
  [session guide](guide/session.md#a-page-that-posts-with-fetch).

- **`@alxia/react-router/lists`: a connection's nodes.** `nodesOf` returns
  the nodes of a GraphQL connection's `edges { node }` in order, and `[]` for
  a missing connection, so a loader stops unwrapping it by hand. See the
  [lists guide](guide/lists.md#a-connections-nodes-nodesof).

- **`@alxia/react-router/lists`: numbered pages over a cursor connection.**
  `connectionPage` serves a loader's `?page=3` over a GraphQL connection paged
  by cursor: it walks `first`/`after` from the start under the API's cap and
  gives the last page when the one asked is past it. See the
  [lists guide](guide/lists.md#numbered-pages-over-a-cursor-connection-connectionpage).

- **`@alxia/react-router/help`: per-role flow docs and the data of a help
  panel.** `loadHelpFlows` parses and validates `docs/flows/<name>.<lang>.md`
  (a front-matter, one `##` per step, four WebP captures) at build time,
  `useHelpFlows` answers the flows of the current route and the user's roles
  in the shape of `HelpSheet`, and `alxia-react-router help check` fails when
  a screen has no flow, a flow cites an unknown route or a capture is
  missing. See the [guide](guide/help.md).

- **`@alxia/react-router/media`: media through the BFF.** `proxyMediaRead`
  and `proxyMediaWrite` are the `loader` and `action` of a `/media/*` route
  relaying the API's `@alxia/media` routes: same-site check, the session's
  Bearer, a 413 before the API for a declared length over the kind's limit,
  both bodies streamed, Range and ETag passed through. Opt-in `onRefusal`,
  `onSuccess`, `forwardQuery` and `requireHeaders` word the answers, pass the
  query string and demand a header on writes. See the
  [media guide](guide/media.md).
- **Link a provider with `socialRoutes()`.** An optional `linkStart` and a
  `link` loader start a link flow for a signed-in user; the one callback
  serves both flows and `complete` is told the `kind`. A `linked` outcome lands
  on the outcome's `returnTo`, else the kept one when not `/`, else
  `paths.linked`, with `?social=linked`. See
  [Linking a provider](guide/session.md#linking-a-provider).
- **`socialRoutes()` keeps `returnTo`.** The checked `?next` rides in the flow
  cookie and reaches `complete` as `returnTo`; a session or second factor with
  none of its own lands on it. See [Social
  sign-in](guide/session.md#social-sign-in).
- **`useRevalidateOnFocus` on `/fetcher`.** The route's loaders are read again
  once when the user comes back to the page after being away for at least
  `minHiddenMs` (30 s by default), with no timer. See [Fresh data on
  return](guide/fetcher.md#fresh-data-on-return-userevalidateonfocusoptions).

### 0.52.0

- **MCP relay** (`@alxia/react-router/mcp`): an app serves an API's MCP and
  OAuth endpoints on its own origin, relayed as a `beforeAll` plugin. See the
  [MCP guide](guide/mcp.md).

### 0.41.0

- **`useVisibleInterval` and `useVisibleRevalidation` on `/fetcher`.** A
  callback, or a revalidation of the route's loaders, runs every N ms only
  while the page is visible, and at once when a hidden page comes back after
  more than N ms. See [Fresh data while the page is
  visible](guide/fetcher.md#fresh-data-while-the-page-is-visible-usevisibleintervalcallback-ms-options).

### 0.40.0

- **A delay-only global bucket for `createSignInThrottle`.** With
  `globalMode: 'delay'`, `wait` answers per key only and `globalDelay()` gives
  a bounded delay (capped at `maxDelayMs`) that grows with the failures past
  `globalMax`, so a flood from many addresses is slowed without turning the
  real user away. Refusing stays the default. See [A delay-only global
  bucket](guide/session.md#a-delay-only-global-bucket).

### 0.39.0

- **`createSignInThrottle` on `/session`.** A failed-attempt throttle for a
  password sign-in: `wait`, `fail` and `clear` per key within a window, a
  bounded number of keys, a global bucket that delays rather than locks, and
  `verify`, which holds password hashing to a small concurrency and refuses
  past a short queue. Per process. See [A sign-in
  throttle](guide/session.md#a-sign-in-throttle).

### 0.38.0

- **`useFetcherPromise` on `/fetcher`.** `run(submit)` returns a Promise
  settled by the fetcher's next new answer, rejected with an `Error` when your
  `refusal(answer)` returns a message. See [One submission's answer as a
  Promise](guide/fetcher.md#one-submissions-answer-as-a-promise-usefetcherpromisefetcher-options).

### 0.35.0

- **A health probe in `createServer`.** `health: '/health'` or `{ path,
  check, timeout }` declares `@alxia/core`'s liveness probe, in text, before
  every middleware. See [A health
  probe](guide/customising-the-server.md#a-health-probe).

### 0.14.0

- **`@alxia/react-router/session` and `/session/model`: a BFF session for a
  janus API.** An app that is the backend of its own pages and calls a GraphQL
  API that signs users in with `@softistx/janus` gets its session from one place:
  `sessionCookies` (the session and, when the API has one, the second-factor
  challenge, in an HttpOnly cookie), `signInFlow` (where a sign-in lands, the second factor,
  the viewer, sign-out), `stepUpSteps` (the code asked before a sensitive
  action), `authLinks` and `TOKEN_PAGE_HEADERS` (the pages a mail's link
  opens). `/session/model` imports nothing and is safe in a component: `safeNext`
  and `signInPath` (redirects that stay on the site), `TOTP_CODE`, and the
  step-up's `stepUpReducer` and `stepUpProps`. Every step that signs in, out, spends or mails refuses a cross-site post. `/errors` gains `attemptsLeftOf`.
  `/errors` also exports `isThrottledReason`, and `attemptsLeftOf` answers `undefined` for a throttled refusal.
  See the [session guide](guide/session.md).

### 0.13.0

- **`reword` in `createApiErrors`.** An optional
  `reword(text, error, { code, values, language })` words a whole family of
  codes once, such as adding a suffix to every `*.errors.referenced` refusal.
  It runs on the final text of an API error, whatever produced it (the
  catalogue, the API's message or `byCode`), and does not apply to `refused`,
  `unavailable` or the entries of `extensions.fields`. See the
  [errors guide](guide/errors.md).

### 0.12.0

- **`@alxia/react-router/document` and `/entry`: the boot of a page.**
  `DocumentNonce`, `useNonce`, `InlineScript` and `CspNonceMeta` give the
  root the response's CSP nonce, an inline boot script that carries it and
  the `csp-nonce` meta; `createPageLanguage` and `textDirection` give the
  page's language and text direction. `entry.server.tsx` becomes
  `export { handleRequest as default, streamTimeout } from '@alxia/react-router/entry'`:
  a streamed shell on Bun's web renderer, the whole page for a bot and in SPA
  mode, no body for HEAD, and the nonce handed to the router, with no
  `@react-router/node` and no `node:stream`.

### 0.11.0

- **`@alxia/react-router/errors`: an API's refusals, worded for the page.**
  A server's GraphQL refusals (`<module>.errors.<slug>`, `params`, `fields`)
  are worded from its error catalogue in the page's language, for forms,
  fetchers, loaders and the error page, with no UI. You get the shape of a
  refusal, the request id and `nextOf`, the catalogue store
  (`createApiMessages`), the form checks' resolver (`apiCodeResolver`), the
  provider (`ApiMessagesProvider`) and the wording of a refusal
  (`createApiErrors`: message, fields and status), the route helpers
  (`routeError`, `errorRequestId`) and the actions' helpers (`fetcherResult`,
  `fetcherRefusal`, `formRefusal`, `submitForm`; `useFormRefusal` on `/fetcher`), the JSON actions (`jsonActions`:
  `readJson` with its same-origin CSRF check, `requireJsonPost`, and
  `readInput` over a Standard Schema) with their fetcher hook
  (`useJsonFetcher`), the catalogue's refresh (`createErrorCatalogue`: read
  on first use with a bounded wait, checked against the API's versions once
  per TTL, `warm()` at startup, `clientMessages()` for the root), and the
  failures of a call (`apiCallFailure`, `operationName`) ([guide](guide/errors.md)).

### 0.10.0

- **`@alxia/react-router/pwa/worker`.** `startWorker({ contract })` is the
  whole service worker on Workbox: the precache, a page load always from the
  network with the offline page when it fails, hashed bundles cache-first,
  other static files stale-while-revalidate, and the update applied on
  request. An app's `app/service-worker.ts` is a few lines; the `workbox-*`
  packages are optional peers ([guide](guide/pwa.md)).
- **`@alxia/react-router/pwa/build`.** `buildWorker({ file })` bundles the
  worker after `react-router build`, with the precache list written in: the
  offline page, every route's code and the fonts you name.
- **`alxia({ worker })`.** With `app/service-worker.ts` in the app,
  `react-router build` writes `build/client/service-worker.js` itself, with
  no script to add; `worker` names another file, tunes the build or turns
  it off.

### 0.9.0

- **`@alxia/react-router/pwa`.** The code with no UI an installable app
  shares, importing nothing: the service worker's contract and cache names
  (`defineWorkerContract`), which requests the worker caches and which
  responses it may store (`cachingFor`, `isStorable`), the precache list read
  from the build, registering the worker and the update notice's store, the
  web app manifest with its language in `?lang=`, and `clearAppCaches` for
  sign-out. Every app-specific name is an option, so two apps never share a
  default ([guide](guide/pwa.md)).
- **`@alxia/react-router/pwa/react`.** `useOnline`, `useServiceWorker({
  enabled })` and `useUpdateNotice`, with the page's one `updateNotice`;
  `react` is an optional peer.
- **`@alxia/react-router/pwa/server`.** `noCache` serves the worker's
  script revalidated on every update check, with the worker's own policy
  (`revalidated` and `WORKER_POLICY` beneath it).

### 0.8.0

- **`withAlxia(fn)`.** A loader, an action or a middleware given `alxia`,
  typed by `Register`, under the generated `Route.LoaderArgs`, with the
  page's `loaderData` still inferred from what it returns.
- **`context.alxia`.** The object `alxiaOf(context)` returns, on React
  Router's provider with no import, typed by `Register` with
  `LoaderFunctionArgs` and `ActionFunctionArgs` from `react-router`;
  `alxiaOf(context)` stays the form for the generated `Route.LoaderArgs`.
- **`ctx.server` in dev.** Under `react-router dev` and `vite preview`, a
  loader's `alxiaOf(context).server` is the server the app's sockets are
  relayed to, so an action's `publish` reaches them as from the build.

### 0.7.0

- **The public URL behind a proxy.** `createServer({ proxy: trustProxy({ trusted }) })`,
  or `alxia({ proxy })` for a server of your own: React Router's
  `request.url` is the URL the client asked for, the scheme and host the
  trusted proxy said, and `ctx.ip` the client's; a direct client's
  forwarded headers are ignored.

### 0.6.0

- **Middlewares around the pages.** `beforeAll` and `configure` take
  `use(logger())`, `use(secureHeaders())` and the other middlewares of
  alxia 0.4, which run on the pages, the client's files declared after
  them, and every request no route matches; the request hooks they replaced,
  deprecated in 0.4, were removed in 0.5.
- **One graceful shutdown.** `start` relies on `@alxia/core`'s `listen`,
  which handles `SIGINT` and `SIGTERM` itself, before `onListen` as
  before: the requests in flight drain within `shutdownTimeout`
  (`listen: { shutdownTimeout }`), readiness turns 503, the `onStop`
  hooks run, then the process exits.

### 0.5.0

- **Loaders typed by core's `Register`.** `alxiaOf(context)` reads the base
  `@alxia/core`'s `Register` names when this package's names no server, so
  an app that registers its context once types its loaders too. This
  package's `Register` still wins when both are declared.

### 0.4.0

- **A self-contained build.** `react-router build` bundles every package
  into `build/server/index.js`, React, React Router and alxia included,
  so `build/` runs with no `node_modules` and a Docker image copies it
  alone. Never in dev; `ssr.external` keeps a package external, and
  `ssr.external: true` every package.

### 0.3.0

- **The server is built for Bun.** `alxia()` adds the `bun` export
  condition to the `ssr` environment's conditions and external
  conditions, keeps `bun` and `bun:*` external whichever runtime runs
  Vite, and targets `esnext`, in dev and in the build, with nothing to
  configure. A package's `bun` variant is the one bundled, and what the
  app sets is kept.
- **A Docker image on Bun.** The guide's Deploying has a multi-stage
  `Dockerfile` on `oven/bun:1`, running `bun build/server/index.js` as a
  non-root user.

### 0.2.0

- **A per-request CSP nonce.** `nonceOf(loadContext)` reads the nonce that
  `@alxia/secure-headers`' `nonce: true`, or a `derive` of the app's own,
  put on the context, so `entry.server.tsx` hands it to `<ServerRouter
  nonce>` and React in three lines. Every script of the page carries the
  nonce of its own response's policy, which needs no `'unsafe-inline'`.
  Neither package depends on the other.

### 0.1.0

- **React Router as a catch-all.** `reactRouter(app, { build })` serves
  documents, single-fetch data, actions, redirects with every cookie, lazy
  route discovery and the error pages, behind every middleware declared
  before it, streamed as React renders them.
- **The context, typed.** `alxiaOf<App>(context)` reads what alxia's middlewares
  built in any loader, action or middleware, through a key that is one
  object however the server was built; `getLoadContext` sets the app's own
  keys.
- **The client's files.** `client` serves `assets/` immutable and the
  copies of `public/` with an hour's cache, through the core's `static` and
  `file`.
- **`HEAD` with headers.** A `HEAD` is answered as its `GET`, less the
  body.
- **OpenAPI.** `isReactRouterRoute` leaves the catch-all and the client's
  files out of a check of `app.routes` against the document, such as
  `@alxia/openapi`'s `matchesSpec`.
- **Zero config, with Vite.** `@alxia/react-router/vite`'s `alxia()`,
  anywhere in `plugins`, is all an app from the official template needs.
  Without `app/server.ts` a default server serves the pages; with it,
  `createServer({ beforeAll, configure, getLoadContext, … })` customises
  the app, and the plugin wires React Router's build, the mode and the
  client folder. Under `react-router dev` the server is loaded through
  Vite's SSR runner, with HMR, its own edits live and the app's context keys
  shared. `react-router build` makes `build/server/index.js` the server,
  prerendering included: run, it listens on `PORT` and `HOST` and stops on
  `SIGTERM`; imported, it starts nothing.
- **`vite preview` serves the built server.** After `react-router build`,
  `bunx --bun vite preview` hands every request to `build/server/index.js`,
  as `bun run start` would answer it: the pages, `/api`, the client's files
  and the app's middlewares. React Router's prerendering runs on the same
  server, so a prerendered page's loader reads `alxiaOf`.
- **`bunx alxia-react-router reveal`.** The package's bin writes the
  default server into the app, `app/server.ts` or `alxia({ entry })`'s
  file: `createServer()` with `beforeAll`, `configure` and
  `getLoadContext` commented, and the `Register` declaration. It refuses
  to overwrite a file already there unless given `--force`, and runs under
  Bun with no Node.
- **WebSockets in dev and preview.** An alxia `ws` route connects under
  `react-router dev` and `vite preview` as from the build, with nothing to
  configure: the plugin relays each upgrade Vite does not claim (HMR, its
  proxy) to a `Bun.serve` of the app, so its middlewares, refusals,
  `socket.data` and handlers run as `listen` runs them, and in dev an edit
  to the server is used from the next connection.
- **Loaders typed with no type argument.** A `Register` declaration beside
  the server types `alxiaOf(context)`; `alxiaOf<typeof server>` and an app
  still work, and with neither it is `BaseContext`.
