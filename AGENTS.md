# AGENTS.md

Instructions for any coding agent working in `alxia`.

## What this repository is

A type-safe HTTP framework for Bun, published as `@softistx/alxia*`:

| package | what it is | peers |
| --- | --- | --- |
| `@softistx/alxia` | the framework: routes and their middlewares (`all(path, …)` one route for every method its path has no route of its own for, ended by a handler or by a middleware that answers, `proxy(url)`, `all.ts`; any `(ctx, next)` function, `defineMiddleware` to share a typed one, `validate`, `responds`, `use(...middlewares)` for the routes after it and every request no route matches, `settle`, `refusalOf`), `derive`, `decorate`, the lifecycle hooks `onStart`, `onStop` and `parser`, groups, plugins (`plugin(…)`), cookies, SSE, WebSockets; `alxia({ errors: 'problem' })`, alxia's own answers as RFC 9457 problems (`errorFormat`, `problemOf`, read from the serving app through `SERVED`, `served.ts`); `health()`, the probes as a plugin app; `listen`'s graceful shutdown on `SIGINT` and `SIGTERM` (`serving.ts`, one process handler per signal in `signals.ts`), `shutdownSignal(ctx)`; `Register`, which an app augments with `context: typeof base`, the chain that builds its context, read by `AppContext` and `defineRoutes(prefix?)`, a plugin built on that context that requires it of the app mounting it; `cloudflareRanges` and `cloudflareRangesFetched`, Cloudflare's published edge ranges for `trustProxy`, `request/cloudflare-ranges.ts`, checked nightly; `requireProxySecret`, paths served to a relay alone (`request/require-proxy-secret.ts`, on `proxy-secret.ts`'s `secretOf` and `app/scope-path.ts`'s fail-closed matching), and `MCP_RELAY_PATHS` / `OAUTH_LIMITED_PATHS` (`request/relay-paths.ts`), the one list `/mcp`'s relay, the guard and an app's deploy read | — |
| `@softistx/alxia-openapi` | OpenAPI spec first: `implemented` and `matchesSpec`, every operation `@softistx/openapi-codegen`'s `alxia` option generates from the document has a route, read from `app.routes`, and with `strict: true` no other, and `apiDocs`, a plugin serving the document and a Scalar or Swagger UI page (pinned CDN versions with SRI, its own Content-Security-Policy, which `secureHeaders` keeps; `matchesSpec` leaves its routes out). Formerly `@alxia/openapi-routes`, renamed at 0.4.0, after the 0.3.0 of the package that held the name and wrote a document from an app's schemas, retired; the old name was removed from the repository at 0.5. A client generator from the document is on its roadmap | core |
| `@softistx/alxia-zod` | Zod coercions (`zq`) | zod |
| `@softistx/alxia-graphql` | GraphQL on `@softistx/graxia` as a route, graphql 17 (`createGraxia`'s options, `graphql(app, options)`, `GraphQLContext`; graxia's plugins, Envelop's through `fromEnvelop` from `@softistx/graxia-envelop`; CSRF prevention on by default, `x-graphql-csrf`, and `csrf: { sameOrigin }` for a cookie-authenticated endpoint; the IDE through `@softistx/graxia-graphiql`, `ide: 'apollo-sandbox'` for Apollo Sandbox; `fieldRateLimit({ fields, key })` and `limitFromStore` are graxia's, re-exported); `boundedStream(source, options)`, a subscription's source bounded by idle and total lifetimes and re-checked, `bounded-stream.ts`; `oncePerRequest(request, key, load)`, a value loaded once per request and key in a WeakMap keyed by the context, `once-per-request.ts`; `clearRequestCache(request)` empties it and `freshPerMutation(resolvers)` does so before each root `Mutation` field): `graphqlExecutor(options)`, a query or mutation run in process through the same graxia options as `graphql()` (`executor.ts`), the server context given by the caller, subscriptions refused; the app's middlewares and typed context, subscriptions over SSE or, with `ws`, over WebSocket (a socket route of core's handing the upgrade to graxia's own `graphql-transport-ws` server; each operation it executes is reported to the observers around it with core's `reportOperation`, a graxia plugin in `operation.ts`, and read by `@softistx/alxia-logger` and `@softistx/alxia-telemetry` with `operationOf`, so neither imports it) | core, @softistx/graxia, @softistx/graxia-graphiql, graphql; dev: logger, telemetry, @softistx/telemetry, for the observation specs |
| `@softistx/alxia-react-router` | a React Router framework app served by the app: the pages as a catch-all behind its middlewares, loaders reading its typed context, the client build's files; `createServer()` (its `health` option, `health.ts`: core's `health({ format: 'text', ready: false })` declared before `beforeAll`, a liveness probe `isHealthRoute` recognises) and `/vite`'s `alxia()` plugin, zero config (it also builds `app/service-worker.ts` after `react-router build`, Bun only): a default server without `app/server.ts`, a runnable `build/server/index.js` built for Bun (the `ssr` environment gains the `bun` condition, `bun` and `bun:*` as builtins, `esnext`, all merged with the app's own) and self-contained under `react-router build` (`resolve.noExternal: true`, unless the app set `ssr.external: true`; a list it sets stays external), so `build/` runs with no `node_modules`; the `alxia-react-router reveal` bin writes the default server out; `/pwa`, the code with no UI an installable app shares and no import at all (`src/pwa/model/`: the worker's contract and cache names, `cachingFor` and `isStorable`, the precache list from a build, the registration and update notice, the web app manifest, `clearAppCaches`), which the page, the service worker, a build script and the server can each import; `/pwa/react`, the hooks (`useOnline`, `useServiceWorker`, `useUpdateNotice`), whose only package import is `react`; `/pwa/server`, `noCache` for the worker's script, whose only package import is `@softistx/alxia`, `/twa`, `assetLinks(config)` for `/.well-known/assetlinks.json` (`ASSET_LINKS_PATH`, `assetLinksDocument`, `assetLinksResponse`, `FINGERPRINT_PATTERN`, `AssetLinksError`; the package name and the SHA-256 fingerprints are validated when it is made, and with no config no route is served, 404; `twaManifest()`, the pure generator of Bubblewrap's `twa-manifest.json` from the web manifest model, with `TwaManifestError`, imports nothing; the `alxia-react-router twa` bin command in `src/cli/twa-*.ts` reads `twa.config.json`, checks the keystore and both password files are mode 0600, refuses a `directory` that is the root, outside it or non-empty without Bubblewrap's `manifest-checksum.txt` (`twa-directory.ts`: `update` deletes files there), reads the web manifest from `manifest` (optional) or, by default, from `https://<host>/manifest.webmanifest` through an injectable `fetch` (`twa-web-manifest.ts`, validated, `TwaCommandError` naming the field), picks `keytool` (configured with a leading `~` expanded, else the JDK of `~/.bubblewrap/config.json`: `Contents/Home/bin/keytool` on macOS, else `bin/keytool`, else the PATH's) and requires `keytool -help` to exit 0 before Bubblewrap runs (`twa-keytool.ts`, home and platform injected for specs), writes the manifest, runs `bunx @bubblewrap/cli` (update, then build) through the injected `Runner` of `twa-runner.ts` so specs never start a process, hands the passwords over in BUBBLEWRAP_KEYSTORE_PASSWORD and BUBBLEWRAP_KEY_PASSWORD never in argv, prints the key's SHA-256 from `keytool` and appends the `.gitignore` entries), whose only package import is `@softistx/alxia` (`boundary.spec.ts`); `/pwa/worker`, `startWorker`, the service worker on Workbox (`src/pwa/worker/`: `plan.ts` decides as data, `start-worker.ts` is the only file that imports the six `workbox-*` packages, `injected.ts` reads the list the build defines as `globalThis.__ALXIA_PRECACHE__`, never at load); `/pwa/build`, `buildWorker` (`src/pwa/build/`: Node's built-ins only, Bun read inside the function), run by `src/vite/worker.ts` from a `buildApp` hook with `order: 'post'`; `/document`, the page's CSP nonce and inline boot scripts (`src/document/`: `nonce.ts` is `DocumentNonce` and `useNonce`, whose browser path reads the property of the first `<head>` script or `csp-nonce` meta, else of the first `script[nonce]`, once, and whose context is one `Symbol.for` key per process (`@softistx/alxia-react-router:document-nonce@1`, written locally since `/document` imports `react` alone); `inline-script.ts` is `InlineScript` and `CspNonceMeta`; `page-language.ts` is `createPageLanguage`, an instance holding the last and the chosen language, with a `browser` option for specs and `useSyncExternalStore`; `text-direction.ts` is `textDirection`, a fixed RTL base-language list), whose only package import is `react`, written with `createElement` (no `react/jsx-runtime`), sharing no chunk with `.`, and `boundary.spec.ts` holds the list (`test/boundary.ts` is the walker the boundary specs share); `/entry`, `entry.server.tsx` for Bun, server only (`src/entry/`: `create-entry.ts` is `createEntry`, `handleRequest` and `streamTimeout` on `renderToReadableStream`, `abort.ts` the timer and the body re-wrap that clears it, `whole-page.ts` the bot and SPA decision), whose imports are `react`, `react-dom/server`, `react-router` and, only when no `isBot` option is given, `isbot` (a lazy `import()`), plus the chunks it shares with `.` (`nonceOf`, `alxiaContext`, a process-wide singleton since the server build bundles a copy) and `/document` (`DocumentNonce`, one context object), `boundary.spec.ts` holding the list; `alxia()` keeps one copy of `react-router` for it: in dev it aliases `/entry` and `/document` to themselves under `serve` (Vite skips its early ssr externalisation for an aliased specifier), and in builds an ssr-only `resolveId` inlines them even when the package is listed in `ssr.external`, so both import the app's `react-router` (`src/vite/inline.ts`); `alxiaContext` and its missing sentinel are one `Symbol.for` pair per process (`@softistx/alxia-react-router:context@1`), the `@1` a shape version that a change to what is stored bumps; `/errors`, an API's refusals worded for the page, with no UI and no `@softistx/alxia` import at runtime, `react-router` and `react` alone (`react-router` requires `react` as a peer and loads it itself; `useJsonFetcher`'s `post` reuses `/fetcher`'s `use-fetcher-promise` files and nothing else of `/fetcher`; `boundary.spec.ts`), one entry and not split like `/pwa/react` since `react-router` is a required peer, nothing runs at the top level and `boundary.spec.ts` holds the import list (`src/errors/`: the structural `ApiErrorLike` and `isApiErrorLike` standing in for `@softistx/graphql-client`'s `ApiError`, `waitMinutes`, `requestIdOf`, `nextOf`, `FormErrors`, `createApiMessages` (the catalogue store, an instance given the app's ICU formatter), `apiCodeResolver`, `ApiMessagesProvider` and `createApiErrors` (the wording of a refusal: `apiErrorMessage`, `fieldErrors`, `apiRefusal`, with the `refused` and `byCode` options; `describe.ts` stays internal; the same `ApiErrors` has `fetcherResult`, `fetcherRefusal`, `formRefusal` and `submitForm`, which take the instance's own wording (`fetcher-result.ts`, `form-refusal.ts`, `submit-form.ts`; `field-placement.ts` places field messages for the last two)), `routeError` and `errorRequestId` (`route-error.ts`: `data` from `react-router`), `isRouteRefusal` and `routeRefusalStatus` (`route-refusal.ts`, no imports: a thrown `data()` with a status, or a `Response`; `/oauth` re-exports them), `jsonActions` (`json-actions.ts`: `readJson` and its same-origin CSRF check, which lives in the internal `same-site.ts` so `/session` runs the same rule without reading a body, `requireJsonPost`, `readInput` over a Standard Schema, `data` and `redirect` from `react-router`) with `standard-schema.ts`, the specification's v1 interface declared locally and type-only so `/errors` names `@softistx/alxia` neither at runtime nor in its declarations (`boundary.spec.ts` checks both), and `useJsonFetcher` (`use-json-fetcher.ts`: `useFetcher` from `react-router`, `post` resolving with the answer through `/fetcher`'s `use-fetcher-promise`); `createErrorCatalogue` (`catalogue.ts`: the instance, `fresh`, `freshAll`, `warm`, `clientMessages`, the TTL check; `catalogue-read.ts`: the first read of a language, one in flight, the bounded wait counted from the read's start, the retry delay; `catalogue-check.ts`: the TTL check and the guards around the app's `ttlMs` and `log`; they take the app's `read` and `versions`, have no runtime import outside `/errors`' own files and log with the `alxia-react-router:` prefix; `log.ts`, the guard that keeps a throwing app log from breaking what reports through it); `apiCallFailure` and `operationName` (`call-failure.ts`: a failed call turned into what a loader throws and logged with the request id, `ApiStatusError` and `ApiUnavailableError` recognised by `name`, never `instanceof`, so no client import; the request, headers and caller stay the app's; its log lines are prefixed by the app's `api`, not `alxia-react-router:`; the guards live in `api-error.ts`, which also holds `isThrottledReason` (exported, the `reason: 'throttled'` test `attemptsLeftOf` answers `undefined` on) and the internal `reasonOf`; `intl-messageformat`, `zod`, `graphql` and `@softistx/graphql-client` are devDependencies of `/errors` for the specs only); `boundary.spec.ts` reads `dist/` for the imports each subpath may have; `/session`, the session of a BFF (an app that renders pages over a GraphQL API that signs users in with `@softistx/janus` and keeps the API's token in its own HttpOnly cookie), whose imports are `react-router` and `/errors`' files, nothing else, and which names no API client (`src/session/`: `cookies.ts` is `sessionCookies` and `serialize.ts` its `serializeCookie` (with the `sameSite` option, `lax` by default), `readCookie` and `secondsUntil`; `signed.ts` is `signedSession`, a stateless HMAC-SHA256 cookie for one local operator (Web Crypto, so async, since the subpath imports `react-router` alone); `sign-in.ts`, `land.ts`, `second-factor.ts`, `viewer.ts` and `step.ts` are `signInFlow`; `guard.ts` is `samesitePost`, the check every step that signs in, out, spends or mails runs first (the native-post redirect of `requireJsonPost`, then the Origin and Sec-Fetch-Site rule of `readJson` through `/errors`' internal `same-site.ts`, never the body); `timed-wait.ts` is `isTimedWait` (a 429 or `isThrottledReason`), the timed-wait reading shared by `step.ts` and `step-up.ts`; `step-up.ts` is `stepUpSteps` (`step-up-signed-out.ts`, its `onSignedOut: 'sign-in'` redirect: `isSignedOut`, `cameFrom` and the `route` wrapper); `links.ts` and `link-token.ts` are `authLinks` and `TOKEN_PAGE_HEADERS`; `link-json.ts` is `handOver` and `handingOver`, a link route's redirects as `{ redirect, replace? }` data for a request with the `X-Alxia-Link: json` header (it imports the header's name from `model/link-post.ts`); `codes.ts` holds the default codes and `janus-names.spec.ts` the `@softistx/janus` words the flow speaks), and `/session/model`, what it shares with the page and imports nothing (`src/session/model/`: `safeNext` and `signInPath` (and `site-path.ts`, the internal check of a path of this site), `link-post.ts` (`postLinkRequest`, `postLinkArgs`, the page's side of `handingOver`: it posts JSON with that header and follows a `{ redirect }`), `TOTP_CODE`, the step-up's answers, `stepUpReducer` and `stepUpProps`), with its own `boundary.spec.ts`; `/subscription`, `createSubscriptionProxy`, a resource route's `loader` (GET) and `action` (POST) relaying GraphQL subscriptions over SSE for a BFF (`src/subscription/`: `allow` maps an operation name to the document the server sends, so the client's `query` and `extensions` are ignored and no GraphQL is parsed (a scanner was refused: it and a real lexer disagree on block strings); `read.ts` reads `operationName` and `variables` under size limits; `proxy.ts` is the same-site check of `/errors/cross-site.ts`'s `isCrossSite`, `documents.ts` the check at creation that each document is its own subscription, the session check, the bearer and the upstream call; `relay.ts` the pulled relay of whole events with a heartbeat, a cap per event and the abort; `refusal.ts` the answers it gives itself and the 429 passthrough), which imports nothing and has its own `boundary.spec.ts`; `/mcp`, `mcpRelay`, a `beforeAll` plugin relaying an API's MCP and OAuth endpoints on the app's origin (`src/mcp/`: `relay.ts` is the internal forwarding core on `@softistx/alxia-proxy`, shareable with a media relay, which adds a session Bearer through its `request` edit where MCP never does; `mcp-relay.ts` holds the body limits and the response hardening, the exact paths being core's `MCP_RELAY_PATHS`, which the API's `requireProxySecret` guards too), which imports `@softistx/alxia-proxy` and `@softistx/alxia` (that list at runtime) and has its own `boundary.spec.ts`; `/api-keys`, `apiKeys`, a user's API keys listed newest first, created behind a step-up (the secret answered once, `no-store`) and revoked (an unknown key counts as revoked) over the app's own GraphQL calls (`src/api-keys/`; `newestFirst` is `src/lists/newest-first.ts`, shared with `/oauth`'s `oauthGrants`), which imports `react-router` alone and has its own entry in `src/pwa/boundary.spec.ts`; `/clavix/react` (`src/clavix/react/`: `ClavixNoticeAlert`, `clavixNoticeReferenceOf` and `ManagedIdentityCard` on `@softistx/material`'s `components`, imports `react` and that alone, `react/boundary.spec.ts`; `clavixAccountUrl` and `clavixAccountMessages` are in `src/clavix/account.ts`, React-free, exported by both), `/clavix`, `clavixRoutes`, a BFF's sign-in with Clavix over `/oidc` (`src/clavix/`: `core.ts` builds the lazy `oidcClient` with PAR, DPoP and the API as the resource, `routes.ts` the sign-in, callback and sign-out modules, `send.ts` `sendOf` (a DPoP `fetch` that refuses any URL outside `api.publicUrl` and `api.internalUrl` with `ClavixOriginError`, never follows a redirect, throws `SessionExpired`), `relay.ts` the media and live relays (same guard, `redirect: 'manual'`), `viewer.ts` the app's viewer query once per request and load, `landing.ts` the sign-in page's state, `step-up.ts` the step-up (`acr_values` and `prompt` from `?step-up=1`, the `clavixStepUpUrl` helper), `api-url.ts` the origin check), which imports `react-router`, `jose` and `/oidc`'s, `/session`'s and `/errors`' files, and has its own `boundary.spec.ts`; `/media/client`, `uploadMedia`, the page's upload on `XMLHttpRequest` (progress, abort via a signal, a typed `MediaUploadError` whose `reason` comes from the status; `src/media/client/`, imports nothing, browser APIs only); `/media`, `proxyMediaRead` and `proxyMediaWrite`, the `loader` (GET, HEAD) and `action` (PUT, DELETE) of a `/media/*` resource route relaying `@softistx/alxia-media` (`src/media/{index,options,path,headers,forward,refusal,respond,read,write}.ts`; the same-site check of `/errors/cross-site.ts`, the headers builder and token guard of `/errors/upstream-headers.ts` (shared with `/subscription`), refusals in the API's `{ error, ...extras }` shape, a `timeout` for the API's headers (504), a 411 for an upload with no length unless `allowUnsized`, the kind, key and size read from the path before the API is called, the session's Bearer and the caller's `headers` the only credentials upstream, the declared `Content-Length` checked against the kind's `maxBytes` (413), both bodies streamed with `duplex: 'half'`, `Range`/`If-None-Match`/`If-Range` up and the API's status back with an allowlist of its headers; opt-in `onRefusal`/`onSuccess` (`respond.ts`, a hook body read to 64 KiB while streaming), `forwardQuery`, `requireHeaders` and `anonymous`, a write relayed with no token), which imports nothing and has its own `boundary.spec.ts`; `/fetcher`, `useSectionSave` and `useRowSave` (headless: a record's section or a list's row saved in place through the route's action, `notice` as data; `section-save.ts`, `section-form.ts`; the answer is `/errors`' `sectionAction` and `SectionResult`, with the app's `fieldOf` and `isStale`), `useFetcherAnswer`, a handler called once per new answer of a fetcher that is idle, the data present at mount counting as seen (`src/fetcher/`), `useFetcherPromise`, one submission's answer as a Promise built on it (`run(submit)`; `refusal(answer)` decides reject; a second call rejects the older with `FetcherPromiseAborted`, as does an unmount), `authRefusal`, a route action's `{ sent, formError, retryAfter, fieldErrors }` as an auth form's refusal (`auth-refusal.ts`, pure, no imports); `useFormRefusal`, a fetcher answer's field errors as the form's `FormErrors` (`use-form-refusal.ts`), and `useVisibleInterval`, `useVisibleRevalidation`, `useRevalidateOnFocus`, `useDebouncedFetcher`, one `fetcher.load` after a pause and from a minimum length, the previous answer kept as stale until the new one lands (`keep` filters which answers may stay, the stale data being the last kept one), a stable `retry`; `/help` (`help/`): per-role flow docs `docs/flows/<name>.<lang>.md` (front-matter `id`, `title`, `roles`, `routes`, `overview`, `captures`, one `##` per step, four WebP captures per screenshot) loaded by `loadHelpFlows` from `import.meta.glob`, `useHelpFlows`/`resolveHelp` in the shape of material's `HelpSheet`, the headless lazy `HelpPanel` (`help/panel.ts`: flows and sheet chunk loaded on the first open, one `onLoadError` and a retry) and `useGuideRole`/`highestGuideRole` (`help/guide.ts`) (imports `react` and `react-router`; its own small YAML subset in `yaml.ts`), and `/help/check` plus `alxia-react-router help check`, the coverage check of routes, flows and captures (Node's built-ins), whose imports are `react` and `react-router` | core, react-router; vite (optional, `/vite`); @softistx/alxia-proxy (optional, `/mcp`); react (optional, `/pwa/react`, `/document`, `/entry`); react-dom and isbot (optional, `/entry`); react-hook-form (optional, `/fetcher`: `SectionForm` fits its `useForm()`); workbox-* (six), optional, for `/pwa/worker`; dev: @softistx/alxia-secure-headers, for the headers spec |
| `@softistx/alxia-cors`, `@softistx/alxia-secure-headers`, `@softistx/alxia-compress` | middlewares given to `use` first, on every response, 404s included; `secureHeaders({ nonce: true })` adds a typed `nonce`, `csp()` writes its policy from directives, `pageHeaders({ https })` is the preset for server-rendered pages (`PAGE_DIRECTIVES`), `cacheControl` keeps pages out of caches, and `clearSiteData()` sends `Clear-Site-Data` on a successful sign-out | core |
| `@softistx/alxia-rate-limit`, `@softistx/alxia-jwt`, `@softistx/alxia-logger` | middlewares given to `use`: typed context, typed replies | core |
| `@softistx/alxia-clavix` | the access tokens an OpenID Connect identity provider issues, verified in an API: `clavix({ domain, issuers, audience, maxIssuers, probation, warm })` returns a `Verifier` that reads the token's `iss` unverified, only to allow it (`issuers.ts`: a listed issuer byte for byte, or exactly `https://<one lowercase ASCII label>.<domain>`; a refused issuer is `issuer` with no fetch) and picks the `createJwt({ discovery, profile: 'rfc9068' })` of that issuer from a pinned map (`warm`), a bounded LRU (`lru.ts`) of verified issuers or a probation LRU of unproven ones (promoted after one verified token); `tenantOf(issuer)` gives the slug, or the tenant a listed issuer maps to; `clavixResource({ issuer, audience, origin, replay, viewerOf })` (`resource/`: `resource.ts`, `viewer.ts` the middleware that runs the guard and turns what the replay store or `viewerOf` throws into a 503 while a throw after `next` stays the route's; `types.ts`) and, on the `./env` subpath (zod, an optional peer), `clavixEnv`/`clavixEnvShape` (`env/`: eager `CLAVIX_*` parsing, `ClavixEnvError`, `secret-file.ts` refusing a directory or an empty file by variable name); `bearer()` maps claims to a `ClavixPrincipal` (`principal.ts`) through `@softistx/alxia-jwt`'s `bearer()` and its extension (`guard.ts`), `requireScope` answers the 403 (`scope.ts`), `ready()` waits for the `warm` issuers' keys; the optional `dpop` verifies RFC 9449 proofs of DPoP-bound tokens, one file per concern in `dpop/` (`options.ts`, `replay-store.ts` the port and its test-only memory store, `nonce.ts`, `jwk.ts`, `htu.ts`, `proof.ts`, `index.ts`; a replay store is required, the proof's `jti` is claimed last) the optional `/webhooks` subpath, a Standard Webhooks receiver of Clavix's user events (`webhooks/`: `webhooks.ts` the receiver, `secrets.ts` checking each secret through `@softistx/janus-webhooks` itself, `events.ts`, `dedupe.ts` and `order.ts` the in-memory stores of the `DedupeStore` and `StatusOrderStore` ports, `route.ts` the alxia plugin; `@softistx/janus-webhooks` an optional peer) and the optional `/machine` subpath, the `client_credentials` client of Clavix's machine users API (`machine/`: `machine.ts`, `operations.ts` the calls, `token.ts`, `proof.ts` the DPoP proofs, `transport.ts`, `graphql.ts`, `parse.ts`, `errors.ts`) (`clavix.spec.ts`, `issuers.spec.ts`, `ready.spec.ts`, `bearer.spec.ts`, `principal.spec.ts`, `dpop.spec.ts`, `dpop-hardening.spec.ts`, `dpop-types.spec.ts`; helpers in `test/dpop*.ts`) | core, jwt |
| `@softistx/alxia-payix` | a client of the Payix payments API and a webhook verifier, on `fetch` and WebCrypto only, no peer: `createPayixClient({ baseUrl, tokenSource, fetch })` (`client.ts`; every create and refund takes a required idempotency key; a refusal is a `PayixError` with `status` and `code`) and `verifyPayixWebhook` (`webhook.ts`; HMAC-SHA256 of `timestamp.rawBody` through `crypto.subtle.verify`, several `v1=` values, `PayixWebhookError` with a `reason`) |
| `@softistx/alxia-inquiry` | public inquiry forms over ports, nothing stored: `handleInquiry(input, ctx)` (`handle.ts`: kind, then the honeypot (a filled trap answers `ok` and sends nothing), the zod schema of the kind (`schemas.ts`), `@softistx/captcha`'s `verify` scoped to the kind, a `@softistx/redis` rate limit per address (`rateLimitFailure` `'closed'` by default), the operator mail with `Reply-To` and an idempotency key from the captcha token, then an acknowledgment claimed with `SET NX PX` once per address per hour), `inquiryChallenge(kind, ctx)`, `inquiryDataOf(formData)`; `ctx.sizes` replaces the demo codes and the `Taille` row (`demoSchemaWith`, empty options throw); texts in `text.ts`, every address and field escaped; the clock, Redis, mailer and replay store are passed in (`context.ts`), none defaulted. Peers: `@softistx/captcha`, `@softistx/mail`, `@softistx/redis`, `zod` |
| `@softistx/alxia-operators` | the operators above a multi-tenant application's tenants, on the global database: `owner`, `admin`, `viewer`; invitations accepted by a verified address; a platform log of identifiers only; `requireTenantAccess`; `operatorsGrant`. No GraphQL or HTTP. The rules depend on the internal `Store<Tx>` port (`store/port.ts`, no driver); the MongoDB code is under `mongo/`, the PostgreSQL code under `sql/` (the `./sql` entry, on `@softistx/sql`; it creates no table). Neither entry reaches the other's driver, types included (the two `boundary.spec.ts`). Behaviour specs run on both stores (`stores` in `test/harness.ts`). Every role and invitation write goes through the store's `locked` (`mongo/locked.ts`: one transaction that first writes the lock document), with the log entry in it; no port is defaulted. Peers: `zod`, and by entry `@softistx/mongo` and `mongodb`, or `@softistx/sql` (optional) |
| `@softistx/alxia-env` | environment variables through any Standard Schema: `defineEnv(shape, { secret, source, fromFile, fileOnly })`, each variable by its own schema (one in `fromFile` read from `<NAME>_FILE` when set, `file.ts`: refused if group- or other-readable, trimmed, one value, both set an error; one in `fileOnly` accepted only from `<NAME>_FILE`, the plain variable refused, a missing file reported under the `_FILE` name), typed, one `EnvError` listing every issue, secrets printed as `***` (`toJSON`, `inspect`, `toString`), `envExample(env)` and the `alxia-env example` bin writing a `.env.example` (which import the module in a mode where `defineEnv` refuses nothing), and the earlier `parseEnv` | — (dev: core, for the `Register` spec) |
| `@softistx/alxia-records` | referential integrity and hard delete over ports: `createReferences()` (`references.ts`: `referencedBy`, `referrersOf`, `labelledBy`, `labelledFieldsOf`, `referenceFieldsOf`, `findReferrers(entity, id, exists)`, with `kindOf` and `kindsOf`) and `purge(ports, input)` (`purge.ts`: find, `guard`, `before`, referrers, remove with history, `delete` audit line, `after` cascade, in one transaction; `subject` fails closed and a referrer refusal is logged as a `read` after the abort). The database and the audit log are ports, so it imports no driver and knows no application | — |
| `@softistx/alxia-modules` | modules for an application: `defineModule` (`module.ts`), `resolveModules` and the readers `typeDefsOf`, `permissionsOf`, `migrationsOf`, `jobsOf`, `textsOf`, `emitsOf`, `resolversOf`, ... (`registry/`: `graph.ts`, `readers.ts`, `jobs.ts`), the `Register` hook and `ModuleMongo`, `ModuleHandle`, `ModuleCoreMongo`, `ModuleCoreHandle`, `CollectionsOf`, `ViewOf` (`types.ts`), and the slots `migration`, `collection`, `scope`, `duration`, `resolvers` that `Register` types once (`SlotOf`, `JobScope`; type test in `test/slots/`, excluded from the package tsconfig like `test/register/`), `assertBoundaries` (`boundaries.ts`). Collections, migrations and resolvers are opaque to it: the host types them. The registered-types specs are a separate project, `test/register/app`, so the fallback stays testable (its `tsconfig.json` maps `@softistx/alxia-modules` to `src` with `paths`; tenancy's `test/register` does the same) | none |
| `@softistx/alxia-tenancy` | tenancy on `@softistx/mongo`: the `TenantStore` contract (`types.ts`: `resolve`, `tenantOf`, `databaseOf`, `scope`, `eachTenant({ withDeleted })`, `forModule`, `modules`, `provision`, `prepare`, `sync`, `migrate`, `migrateTenants`, with `TenantMigration` among its types) answered by `perOrganization` (`per-organization.ts`: the host's core database plus one database per organisation named `<prefix><id>` or by a function, `slotNaming` for tests in `names.ts`; the tenant from a configurable header, id or slug; a `Membership` port that gives the check and the role; the registry is a `TenantRegistry` port the host adapts) and `single` (`single.ts`: one database, one fixed tenant, no header, no membership), `createTenantDatabases` (`databases.ts`, the bounded cache), `lazyScope` and `viewerMemberships` (`scope.ts`), the loops over every database (`migrate.ts`, which also holds `migrateEachTenant`: tenants only, a per-tenant `{ ok | error }` result), `forModule` and `bindModules` (`modules.ts`: the migration lists, the registry's sorted by id then the explicit ones after them in their given order, never re-sorted; a module's typed `{ mongo, core }` handles, and the migrations read from the `modules` registry), `TenancyError` and `ModuleWiringError` (`errors.ts`). The contract is run against both stores by `test/contract.ts`; specs need a replica set (`mongodb-memory-server-core`, started by `test/setup.ts`) | modules, @softistx/mongo, mongodb; dev: zod (specs) |
| `@softistx/alxia-events` | an event bus on `@softistx/mongo` and `@softistx/redis` with a transactional outbox: `eventsModule` (`collections.ts`: `_outbox` TTL 7 days after `dispatchedAt`, `_inbox` unique `(eventId, subscriber)` TTL 30 days), `createEvents({ store, queues?, batchSize? })` (`events.ts`: `emit`, `drain(tenant?)`, `relay`, `work`, `deadLetters`, and the boot checks of `emits` and subscribers, `registry.ts`), `emitEvent` (`emit.ts`: written through a transaction's handle, a payload that is JSON, a declared type), `deliver` (`deliver.ts`: inbox row plus handler in one transaction, a duplicate is a no-op), `dispatchPending` (`dispatch.ts`: the tenant's pending events in `_id` order to `send`, marked dispatched after), `makeRelay` (`relay.ts`: a `withLock` leader lock, an idle backoff), `eventsQueue` (`queues.ts`: `events.<module>`, a job carries the envelope, `jobId = <eventId>:<module>:<type>`). Runs unchanged on the `single` and `perOrganization` stores; its specs need a replica set (`mongodb-memory-server-core`), the relay's also Redis (`REDIS_URL`; they fail, not skip, without it) | @softistx/alxia-modules, @softistx/alxia-tenancy, @softistx/mongo, @softistx/redis, mongodb, zod |
| `@softistx/alxia-access` | permissions, roles and guards on `@softistx/alxia-modules`: the `Permission` type (`<area>:read\|manage`, `permission.ts`), `createAccess(modules, { roles, all, roleOf })` building the role catalogue (`catalogue.ts`; an `AccessCatalogueError` at boot for a bad or undeclared permission and a grant to an unknown role; a duplicate permission is the registry's `ModuleGraphError`, `modules.duplicate-declaration`), the guards `requireViewer`, `requireMember`, `requirePermission`, `requireAnyPermission`, `requireSelf`, `can` (`guards.ts`) over the tenant scope's `member`, `scopeOf` and `permissionsReadWrite` (`scope-guards.ts`), and `refusalMapper`, `refusalOf`, `withRefusals` (`refusals.ts`) mapping refusals to the host's error codes | modules |
| `@softistx/alxia-cache` | HTTP response caching, a store contract and a memory store | core |
| `@softistx/alxia-proxy` | a reverse proxy to an upstream fixed at declaration, or a list of them taken round-robin (`upstreams.ts`), a request retried on the next only when its connect provably never reached one — refused, or a failed lookup, and for a body before the upstream pulled a chunk (`retry.ts`, `retry.spec.ts`) — with a `cooldown` for an upstream that failed to connect: `proxy(target)`, a middleware given to `use(path?, …)` that never calls `next`, `proxy.mount(prefix, target)`, a plugin forwarding everything under a prefix with `Location` and cookies rebased, `proxy.ws(target)`, a socket route's relay handlers; bodies streamed both ways on Bun's `fetch` (`decompress: false`, `redirect: 'manual'`), hop-by-hop headers stripped, `X-Forwarded-*` set, a 502 or 504 thrown as an `HttpError`, the upstream fetch aborted with the client's request. The path is set on a copy of the target and its origin checked before the fetch, so no request chooses the host (`ssrf.spec.ts`) | core (dev: jwt, rate-limit, for its specs) |
| `@softistx/alxia-language` | the request's language, typed by the supported ones | core |
| `@softistx/alxia-i18n` | translations on `@softistx/i18n`, the language from `@softistx/alxia-language`; messages kept in a database as rows `{ key, language, text }` with no client: `defineCodes`, `catalogueOf` / `resolveCatalogue` (stable SHA-256 `version`), migration seeds over a `TextStore` (`removeTexts` vs `restoreTexts`), `assertCoverage` | core, language, @softistx/i18n |
| `@softistx/alxia-context-storage` | the request's context through `AsyncLocalStorage`, as nxgt-core reads Hono's with `hono/context-storage`; typed by an app, by default the one core's `Register` names, and required of the app that uses it | core |
| `@softistx/alxia-telemetry` | a server span per request, on `@softistx/telemetry`; a socket's upgrade one that ends with its answer, and each operation a socket's plugin reports with `startOperation` one of its own, a child of it (`socket.ts`) | core, @softistx/telemetry |
| `@softistx/alxia-media` | media through the API: `defineMediaKind` (per kind: `authorizeWrite`, `authorizeRead(ctx, key)` or `public`, `authorizeDelete` (each `authorize*` may answer a `MediaDenial` `{ code, status, params? }`, `refusalOfVerdict` in `refusal.ts`), `accept`, `maxBytes`, `throttle`, `quota(ctx, { declared, type })`, `sizes`, `sniff`, `keepOriginal: false` (held in memory, only renditions stored), `scan` (a structural `MediaScanner` port, no scanner dependency: `scan-types.ts`, `scan-check.ts`, `scan-session.ts`; the verdict before any rendition and before the key)), `mediaRoutes(kinds, { bucket, prefix, keyPrefix, uploaded })` (`keyPrefix(ctx, kind)` folders every object of a request, `mediaPlace` in `key.ts`; `uploaded` shapes the 200 body), a plugin (`definePlugin<Requires>()`) declaring `PUT <prefix>/<kind>` (raw body in, `{ key, contentType, size }` out), `GET <prefix>/<kind>/<key>[/<size>]` (`open` streamed with `Range`: 206/416, `ETag`/`If-None-Match` 304, `If-Range`; a refused reader and a missing object are the same 404; a key that is not a lower-case UUID is a 404 before the bucket) and `DELETE` for a kind with `authorizeDelete`; an upload checks permission, then `throttle`, then type, declared length (413), `quota` (given the declared length, before the body), emptiness and the magic bytes (`sniff.ts`, 415), and streams a body that declares its length into `put({ size })` while a chunked one is held up to `maxBytes`; refusals are `MediaRefusal` (`refusal.ts`), answered `{ error: code }` or as a problem, or by the `refusal` option; keys are returned, never URLs, and the bucket stays private; a kind's `renditions` (`{ types, make, keyExtension? }`, `rendition.ts`; `keyExtension` ends each rendition key in `.<ext>`, which `mediaPlace(kind, prefix, extension)` adds to a size and `mediaObjectKey` never does; `withImageRendition({ keyExtension: true })` sets it to the format) are made once the upload is stored, from its bytes read back, and stored under its `sizes` before the `PUT` answers (a failure removes the file and what was written of them; `GET` never makes one); `/image`, `withImageRendition` (`src/image/`, with `crop: 'query'` or a function of the request, `invalid_crop` 400), gives an image kind its `sizes` and `renditions` from `@softistx/image` (WebP or PNG squares, both encoded by it, `quality` WebP-only and a `TypeError` with `format: 'png'`; peer `^0.5.0`), imported in `peer.ts` by a literal top-level `await import('@softistx/image')` (never a computed specifier, which a bundled server would miss; `bundle.spec.ts` bundles an app) so a missing peer fails at startup with what to add; `src/image/boundary.spec.ts` holds the boundary of that import. Specs run on SeaweedFS from `@softistx/s3/testing` | core, @softistx/s3; @softistx/image (optional, `/image`) |
| `@softistx/alxia-redis` | rate-limit and response-cache stores, idempotency, caches and locks, on `@softistx/redis`, and `redisDpopReplayStore` for clavix's `dpop` (`dpop-replay-store.ts`, `SET NX PX`, structurally typed) and `redisWebhookDedupeStore` and `redisWebhookStatusOrderStore` for clavix's `/webhooks` (`webhook-stores.ts`, owned leases and a later-wins instant in Lua, structurally typed) | core, @softistx/redis, zod; rate-limit and cache (optional) |
| `@softistx/alxia-janus` | sessions, refusals and permissions, on `@softistx/janus` | core, @softistx/janus |
| `@softistx/alxia-di` | dependency injection on `@softistx/di`: `di(container, { slots })`, a middleware adding a lazy `scope` per request, disposed of once the route has answered (`di.ts`, `lazy-scope.ts`); `deps.expose({ key: Token })`, a middleware adding resolved values by key, each Token checked against the Container and the `di` required before it by the types (`expose.ts`, `types.ts`); `deps.lifecycle`, a plugin that disposes of the Container when the last app it was given to stops (`lifecycle.ts`). No registry on the app: never `app.services` | core, @softistx/di |
| `@softistx/alxia-create` | `bunx @softistx/alxia-create [dir] [--template minimal\|api\|graphql\|react-router\|product] [--auth none\|clavix] [--tenancy single\|multi]` (`--tenancy` is for `product` only, prompted along with the template, `single` by default; `--auth` is for `graphql` and `react-router` only, refused for other templates, and prompted only when the template itself is prompted; `product` is one repository of `apps/api` and `apps/ui`, Clavix built in, its sources written `dir:prefix` with a `removes.json` and nested `package.merge.json`, `--tenancy multi` lays `layers/product-api-multi`, `layers/product-ui-multi` and `layers/product-multi` over it): the `create-alxia` bin, no module. Each template is files under `templates/<name>/`, copied by one `copyTemplate` (`src/copy.ts`) that rewrites `package.json` (`workspace:^` on `@softistx/alxia*` replaced by the ranges it was published with), replaces the stored manifest's `name` (`my-app`, `my-api`, `my-graphql-api`), as a whole word, by the project's in every other text file (the README's `docker` commands), and renames `gitignore` and `_bunfig.toml`, which `bun publish` drops, to `.gitignore` and `bunfig.toml`, and `_biome.json`, which this repository's Biome would refuse as a nested root, to `biome.json`. A template is an ordered list of source directories (`sourcesOf(template, auth)` in `src/copy.ts`; `--auth clavix` on graphql gives graphql → `layers/clavix-api` → `graphql-clavix`; on react-router, react-router → `layers/clavix-bff` → `react-router-clavix`): a later source replaces an earlier file only when its `overrides.json` (an array of stored paths) names it, any other collision is an error, and every nested `package.json` is resolved and bumped like the root's. A source's `package.merge.json` is merged into the root manifest only: shallow, per field (each object field such as `dependencies` merged key by key, keys sorted, a later source's key winning; arrays and scalars replaced), and never written out. Every template ships Biome: a standalone `biome.json` (spaces, double quotes, recommended rules), `@biomejs/biome` pinned exactly at the workspace's version, the scripts `lint`, `format`, `check`, `check:ci` (`biome ci`; `bun ci` is Bun's install) and `verify`, and `.vscode/`; a new project passes `bun run check:ci` with no finding. `minimal` is one route: `src/index.ts` exports `alxia().get('/', …)` and listens only `if (import.meta.main)`, `src/index.spec.ts` calls it with `app.request`, one dependency (`@softistx/alxia`), no OpenAPI, no generator, a Dockerfile that bundles `dist/index.js` (`verify`: `check:ci`, `typecheck`, `test`), and it is the template the README recommends first, and the prompt's default. `api` is alxia's own and spec first: `openapi.yaml` describes its operations, `bun run generate` (`nxgt-openapi generate`, `openapi-codegen.config.ts`, `alxia: true`, `validationErrors: false`) writes `src/generated/`, which is committed and which Biome skips (`!!**/src/generated`), `src/context.ts` holds the base (`decorate`) and its `Register` declaration, `src/routes/todos.ts` binds each route with `defineRoutes().route(operation, ...middlewares, handler)`, `src/context.ts`'s base answers in `errors: 'problem'`, `src/app.ts` is `base.plugin(health()).plugin(apiDocs({ spec, enabled: env.API_DOCS })).plugin(todoRoutes)` with `import spec from '../openapi.yaml'` (bundled, so the dist-only image serves it; `@softistx/alxia-openapi` a dependency), `src/env.ts` is its `defineEnv` (`PORT`, `API_KEY` — required outside development and test, redacted — and `API_DOCS`, on in development alone), `src/app.spec.ts` asserts `@softistx/alxia-openapi`'s `matchesSpec` and calls the app through `@nxgt/openapi-httpyz` bound to the generated `operations.ts` (`createOpenApiClient(createHttpClient({ baseUrl, fetch: (request) => app.fetch(request), headers }), operations)`; `@nxgt/httpyz` and `@nxgt/openapi-httpyz` are devDependencies, and a second client with `validate: { request: false }` sends the requests the spec refuses; `paths.ts` is still generated, as `@softistx/openapi-codegen` always writes it, and unused by the template), with one `app.request` test, and `verify` starts with `bun run generate --check`; it has a Bun `Dockerfile` that builds `dist/server.js` and holds `dist/` alone (`start` runs `NODE_ENV=production bun dist/server.js`), `.dockerignore` and `.env.example`; `graphql` is schema first on `@softistx/alxia-graphql` (graxia: `@softistx/graxia`, graphql 17): `schema.graphql` is the contract, `bun run generate` (`graphql-codegen --config codegen.ts`: `typescript` and `typescript-resolvers`, `contextType: ../context#Context`, `mappers`) writes `src/generated/resolvers.ts`, committed and skipped by Biome, `src/context.ts` holds the base (`decorate({ env, db }).use(viewerOf)`, an inline middleware that types `viewer`) and `Context = GraphQLContext<typeof base, { loaders: Loaders }>`, `src/loaders.ts` builds the DataLoaders (`Note.author` loads its users in one batch, `findUsers` in `src/store.ts`) per request, in `src/app.ts`'s `context` option, never shared since a loader caches (a spec asserts one batch for N notes and one per request), `src/resolvers.ts` is `Resolvers`, `src/schema.ts` imports `schema.graphql` with `{ type: 'text' }` (declared by `src/graphql.d.ts`, bundled by `bun run build`), a subscription over server-sent events, `src/env.ts` (`defineEnv`), `src/app.spec.ts` POSTs `/graphql` through `app.request`, and `verify` starts with `bun run generate --check`; `react-router` is React Router's official scaffold committed as generated plus `examples/react-router`'s alxia layer, its Bun `Dockerfile` included. No scaffold runs at creation. Every dependency is moved to the registry's newest at creation: alxia's within the ranges it was published with (the newest of the same minor while npm has not propagated the exact version yet), the rest within alxia's peer ranges; `@biomejs/biome`, pinned exactly, moves to the newest patch of its own minor, while the `api` template's `@softistx/openapi-codegen` and the `graphql` template's three `@graphql-codegen/*` stay at the exact versions the templates ship (`KEPT_EXACT`), since `verify`'s `generate --check` fails on a generator patch that writes `src/generated/` differently | — (dev: core, clavix, env, graphql, openapi, react-router, redis, tenancy, whose versions it writes; @softistx/openapi-codegen, @nxgt/httpyz, @nxgt/openapi-httpyz, @graphql-codegen/*, graphql, @softistx/graxia, dataloader) |

Its skeleton is `softistx/nxgt-http`'s: the Bun workspace, the root
`build.ts`, Biome, changesets, `scripts/publish.ts` and `verify:artifacts`.
A check added there is a check to port here.

## `examples/`

`examples/` holds applications, not packages. Each is `private` and
unscoped, and declares the packages by their npm range (`^0.1.0`), as a
user's app would, not by `workspace:^`: Bun links a range a workspace
member satisfies to that member, and `changeset version` moves the ranges
with each release (measured on a simulated minor of core). They are workspace
members, so one `bun install` covers them and Biome lints them, each in
its own style when it has a `biome.json`. The root `typecheck` and `test`
run theirs after the packages' (`scripts/workspace.ts <script> packages
examples`), so an example that no longer compiles or answers fails CI like
a package. The release scripts never see them: `publish.ts`,
`verify-artifacts.ts` (through `scripts/artifacts/packages.ts`) and
`check-nxgt-versions.ts` read `packages/*` alone, and a spec of each says
so. `newest-peers.ts` and `newest-majors.ts` take their ranges from
`packages/*` alone too, then move an example's own copy of each peer they
pinned (`followPins`), since two copies of vite do not work together. An
example's other dependencies still float in those jobs. Every example
defines `typecheck` and `test`, which the root runs. A change
confined to `examples/` needs no changeset. The convention is nxgt-data's.

| example | what it shows |
| --- | --- |
| `examples/react-router` | React Router's official template (`bunx create-react-router@latest`, committed as generated), then `@softistx/alxia-react-router` added in four changes (`bun add`, `alxia()` in `vite.config.ts`, `dev: NODE_ENV=development react-router dev` and `start: NODE_ENV=production bun build/server/index.js`, a `bunfig.toml`), the template's Node `Dockerfile` replaced by a multi-stage one, built on `oven/bun:1.5.0` and run on `oven/bun:1.5.0-alpine`, whose image holds `build/` alone, then an optional `app/server.ts`. That file holds `createServer()` with logger, compress and secure-headers with a nonce per request and a policy the pages pass, a cookie session deriving `user`, `POST /api/todos` validated by Zod, `getLoadContext` and the `Register` declaration. On top of the template: `app/root.tsx`'s `<Outlet />` wrapped in React's `<ViewTransition>`, its `update` `"none"` unless the pathname changed, so a fetcher's answer or a new `?q=` does not animate, and `app/app.css`'s `prefers-reduced-motion` rule (React Router 8.5 deprecates its own view transition options for it; `scripts/regenerate-react-router-template.ts` adds both to the template), `app/entry.server.tsx` as the one-line re-export of `@softistx/alxia-react-router/entry` (which hands the router the response's nonce, so no `@react-router/node`); `app/root.tsx` is React Router's own and passes no nonce by hand; the home loader reading `alxia.user` through `withAlxia` (and `test/route-types.ts` proving its types under typegen), a sign-in action, a todo form with a 400, and a page streamed behind `<Await>`. `app/server.spec.ts` builds it and runs `bun build/server/index.js` on a free port, `app/server-dev.spec.ts` starts `react-router dev` on a free port to check the nonce on every script there, and `app/server-default.spec.ts` builds a copy without `app/server.ts` to check the default server (their helpers are in `test/server-helpers.ts`). |

## Principles

- **No package has a dependency.** What one needs at runtime is a peer:
  `@softistx/alxia`, `zod`, `@softistx/graxia`. Bun's and the web platform's own APIs —
  `Bun.CookieMap`, `Bun.file`, Web Crypto, `CompressionStream`, `node:zlib`
  — are not dependencies. `verify:artifacts` fails a manifest with a
  `dependencies` field that lists anything.
- **The core knows no validator.** It reads `~standard`, and nothing in
  `@softistx/alxia` or `@softistx/alxia-openapi` names Zod. What only Zod can do goes in
  `@softistx/alxia-zod`. Specs may use Zod, a devDependency, and `core` has a spec
  with a schema written by hand to keep it honest.
- **A store is a contract, with two answers.** What keeps state —
  `@softistx/alxia-rate-limit`, `@softistx/alxia-cache` — defines its store's interface and
  ships a memory store; `@softistx/alxia-redis` answers the same interface across
  processes. The plugin never knows which it was given.
- **Modular by plugin, not by option.** A feature that can live outside the
  core does, as a package: a middleware given to `use` when it acts on
  requests, a plugin when it adds routes or `decorate`s. A plugin is either
  an app given to `plugin` — it adds context, routes or typed replies — or
  a function `Plugin`, given to `plugin` too, that returns the app
  unchanged in type; `plugin` takes exactly one, and throws when a function
  returns anything but an app. `use` takes middlewares alone, and throws
  when given an app. Plugins use the core's public API only: if one needs
  more, export it from the core.
- **The types are the product.** A mistake a type can catch is a compile
  error: a params schema that does not read the path, an unknown key in a
  route, an undeclared status, a body its schema refuses. Each has a
  `@ts-expect-error` in a spec; a new check gets one too, and a probe that
  the assertion really fails when wrong.
- **The spec is the contract.** alxia is OpenAPI spec first: the document
  is the source, written, never generated from the app. The routes are
  bound to the operations generated from it (`@softistx/openapi-codegen`'s
  `alxia` option, in the `api` template), `@softistx/alxia-openapi`'s `matchesSpec`
  checks that every operation has its route (a route the document lacks,
  proxied or hand-written, is reported as `extra`, and fails only under
  `strict: true`), and a client is generated from the same
  document by the developer's own generator. The server's types
  check a handler — what its middlewares add, its `reply` against its
  `responds`, its path — and accumulate no route table for a client:
  `Alxia<Ctx, Prefix>`, and a route returns the app unchanged in type. A
  handler cannot return a raw `Response`. A middleware's `Response` is
  outside the contract: use it only for what no operation describes. An
  `all` route may end with such a middleware in place of a handler
  (`AllEnd`, `boundary.ts`'s `ended`); it serves no operation, and
  `matchesSpec` lists it as `ALL`. Every route method shares one set of
  forms, `RouteApp<Method, …>` (`route-method.ts`): a form that read the
  method would make each method cost an instantiation of them again.
- **Order is meaning.** A middleware given to `use`, a `derive` and a
  `decorate` apply to the routes declared after them, at runtime and in the types
  alike; a group's stay inside it — its routes, and the requests no route
  matches under its prefix — and so do a plugin's that has a prefix of its
  own (`Scope.enclose`, `absorb`), which then adds nothing to the context
  after it (`MountedIn`). A 405 or a 426, which name a path's methods,
  also run the chain in force of every route at that path, after the
  app's, in declaration order, each owner's on its own copy of the
  context, so one group's `derive` never passes another's guard
  (`guarded.ts`; `in-force.ts` tells a hook in force from a route's own):
  an unprefixed group's guard refuses them as it refuses its routes, and
  a 404 runs the app's chain alone. The app's `use()` middlewares also wrap
  the router: a request no route matches — a 404, a 405, a preflight —
  runs every one of them, wherever declared, in declaration order, then
  its answer, so a `use()` after a route runs on unmatched requests and
  never on that route. A route's middlewares run in the order given,
  `validate` and `responds` among them, and what one passes `next` is
  typed only after it. Errors are rejections through `next()`; what no
  middleware catches is answered at the route boundary, outermost — an
  `HttpError`'s status and body, a 500, in the serving app's `errors`
  format (`answers.ts`) —
  and `settle(ctx, next())` gives an observer that answer early without
  swallowing the error: once the observer returns, the error goes on to
  the middlewares around it (`settled.ts`), and the response it made is
  sent when none catches it. So an observer (logger, telemetry,
  secure-headers, cors, compress) goes first, and a try/catch middleware
  after the observers, so they see its reply; it catches the error
  wherever it stands. Keep the runtime and the types in step.
- **One route model.** A route, a socket's upgrade and `route(operation)`
  take the same `...middlewares`, each a plain `(ctx, next)` function, and
  `use(...middlewares)` gives them to every route declared after it,
  before the route's own. What a middleware passes `next` is inferred, and
  the middlewares after it read it typed; each is checked against the
  context in force where it stands (`Step` and `Missing`,
  `types/step.ts`), so a middleware that reads what that context does not
  give is one compile error on it, naming the key. `use(path, …)` is
  matched against the request's path: decided at declaration when the
  route's own pattern settles it (`reach` in `scope-path.ts`), checked per
  request with a pattern compiled once when it does not, so a
  `/users/:id` route requested as `/users/admin` runs
  `use('/users/admin', …)`. The request's path is read fail closed, as the
  router, the static files and React Router read it: segments decoded, an
  encoded `/` splitting one, empty ones collapsed, compared without case;
  a path without `%` nor `/.` is read in place, allocating nothing. A
  plugin's `use(path, …)` is rebased with its routes when it is mounted.
  `chain.ts` runs a route's chain and the unmatched chain alike. Every
  package middleware is given to `use`. `use` refuses an app, and a
  `validate` or `responds` (their mark, `Symbol.for`, shared by two copies
  of core), and a middleware given a path adds nothing, a compile error
  otherwise: a subtree's context is a group's. `derive` stays, the
  shorthand for a middleware that only adds. The forms 0.4 deprecated — the
  request hooks, a list of hooks and the two helpers that made them, a
  schema before the handler or in the options, `use(plugin)`,
  `plugin(middleware)` —
  were removed in 0.5, and each throws or fails to compile with a message
  naming what replaced it (`removed-forms.spec.ts`). Every package factory
  is marked with `markFactory` (`Symbol.for('alxia.factory')`, shared by two
  copies of core), so `use`, a route and `plugin` refuse it uncalled at
  declaration; a new factory is marked too, with an `uncalled.spec.ts`, and
  the middleware it makes is a named function, which the route table shows.
  `compose` (`compose-middlewares.ts`) is flattened into the chain at
  declaration (`membersOf`), so it costs nothing per request.
- **Dev helps cost nothing outside dev.** `alxia({ dev })` (`dev/mode.ts`,
  on only when `NODE_ENV` is `development`: it fails closed) gates the route table,
  the 404 and 405 `hint` and the dev error page (`src/dev/`); the serving
  app's `dev` is read through `servedOf(ctx)`, and production's 404 and 500
  paths read one boolean more, never build what dev adds. Check the chain
  bench with `NODE_ENV=production` against the base when touching them.
- **Register the base, not a key.** `Register` names the chain that builds
  the context (`context: typeof base`), never the app that mounts the
  routes, whose type would then read itself (TS7022), and never a context
  key, which would type routes declared before what adds it. What reads it
  requires it: `defineRoutes()` carries the registered context in its own
  as a requirement `plugin` checks (`RequiredIn`, `Mounted` in
  `plugin-method.ts`), and `contextStorage()` marks its plugin with it.
  `defineAppMiddleware(fn)` reads it too (`RegisteredContext`), and is
  refused where the context does not give it; `defineMiddleware(fn)` reads
  `BaseContext` alone (`Requires = Empty`, as an inline middleware), so a
  middleware the registered base is itself built with stays sound, and a
  package's middleware names what it reads (`<Requires>`), never the app's
  registration.
  `alxia()` stays on `BaseContext`. A spec that
  needs `Register` augmented runs `tsc` on a program of its own under
  `test/register/`, which the package's `tsconfig.json` excludes, and
  core's `test/declarations/registered.ts`, excluded too, is compiled by
  the declaration build alone.
- **What leaves the server is the schema's output.** A reply, an event, a
  socket message is validated and sent as its schema gives it back.

## Layering

```
core ◄── openapi, graphql, cors, secure-headers, compress, rate-limit, jwt, logger,
         telemetry, janus, context-storage, cache, language, proxy, di
         i18n ◄── language
         openapi (dev: secure-headers, for the apiDocs spec)
         janus   (dev: i18n, language, @softistx/i18n for its specs)
         proxy   (dev: jwt, rate-limit for its specs)
         jwt ◄── clavix
         janus-webhooks ◄── clavix (webhooks, optional peer; dev for its specs)
         media   (peer: @softistx/s3; @softistx/image, optional, for /image; dev: its testing subpath, SeaweedFS, for the specs)
         redis ◄── rate-limit, cache (optional peers: the stores' contracts)
         graphql        (peers: @softistx/graxia, @softistx/graxia-graphiql, graphql;
                         dev: logger, telemetry, @softistx/telemetry for its specs)
         react-router   (peers: react-router; dev: secure-headers, for the headers spec of server.spec.ts; proxy, optional, for /mcp; @softistx/graphql-client, optional, for /subscription/react (imports react and @softistx/graphql-client/react alone; its rules are `backoff`, `classify`, `versions`, `scheduler` and `reconnect`, apart from React and spec'd with a fake clock); vite, optional, for /vite; @softistx/material, optional, for /clavix/react; jose, optional, for /oidc (imports react-router and jose alone, plus /session's cookie and `safeNext` files and /errors' `page-path` file; boundary.spec.ts) and /clavix (imports react-router, jose and /oidc's, /session's and /errors' `page-path` files alone, no @softistx/alxia-clavix; clavix/boundary.spec.ts); react, react-dom and isbot, optional, for /pwa/react, /session/react, /lists, /oauth/react, /link, /fetcher, /document and /entry; workbox-* (six), optional, for /pwa/worker; /pwa imports nothing, /session/react, /lists and /link only react and react-router, /fetcher only react and react-router (boundary.spec.ts), /document only react, /entry react, react-dom, react-router and, without an `isBot` option, isbot, /errors only react-router and react (react-router requires react as a peer and loads it itself; `useJsonFetcher`'s `post` reuses /fetcher's `use-fetcher-promise` and `use-fetcher-answer` files alone; boundary.spec.ts), /api-keys only react-router (and react for types), /session only react-router and /errors' files, /session/model nothing, /subscription, /media and /media/client nothing (their same-site rule is `/errors/cross-site.ts`, and the headers they build and the token guard `/errors/upstream-headers.ts`, which import nothing), /pwa/server and /twa only core, /pwa/build only Node's built-ins; dev: openapi, compress, intl-messageformat, zod, graphql, @softistx/graphql-client, @softistx/janus for its specs)
zod             (peer: zod; dev: core for its specs)
env             (standalone; dev: core for its Register spec)
records         (standalone; no peer, no dependency)
modules         (standalone; no peer, no dependency)
tenancy         (peers: @softistx/alxia-modules, @softistx/mongo, mongodb; dev: zod, mongodb-memory-server-core for its specs)
events          (peers: @softistx/alxia-modules, @softistx/alxia-tenancy, @softistx/mongo, @softistx/redis, mongodb, zod; dev: mongodb-memory-server-core for its specs)
operators       (peers: zod; optional: @softistx/mongo and mongodb, or @softistx/sql; dev: mongodb-memory-server-core and a PostgreSQL for its specs)
access          (peer: @softistx/alxia-modules)
create          (no peer; dev: core, env, graphql, openapi, react-router: the versions its projects install;
                 @softistx/openapi-codegen and @graphql-codegen/*, the versions the api and graphql templates pin;
                 @nxgt/httpyz and @nxgt/openapi-httpyz, the api template's test client)
```

A package that uses a sibling declares it by `workspace:^`, as a peer and a
devDependency, and imports it by its published name, which resolves through
`node_modules` to the sibling's `dist/`. **There are no cycles.**

## Adapters to the nxgt suite

An integration with something the nxgt suite already does — telemetry,
Redis, identities — is an adapter over the nxgt package, never a second
implementation: `@softistx/alxia-telemetry` is `@softistx/telemetry`, `@softistx/alxia-redis` is
`@softistx/redis`, `@softistx/alxia-janus` is `@softistx/janus`, `@softistx/alxia-di` is `@softistx/di`. The
nxgt package is a peer. Where the suite has a Hono adapter, the alxia one
mirrors it — `@nxgt/telemetry-hono`, `@softistx/janus-hono`, `@nxgt/di-hono` — and the table
below records what is kept twice.

- **Bun 1.4.4.** `@softistx/redis` needs Bun 1.4's `RedisClient`; the
  repository pins the version nxgt does.
- **A Container shared by forks.** A fork runs its base's `onStop` once of
  its own, so a base whose `onStop` disposes of a Container breaks every
  other fork still serving from it: their next request rejects with
  `DI_CONTAINER_DISPOSED`. `@softistx/alxia-di`'s `deps.lifecycle` keeps the server
  each app started (`onStart`'s argument) in a Set held per Container (a
  module-level WeakMap, so every `di()` over one Container shares it), and
  disposes of the Container when the server `onStop` is given empties it;
  `undefined`, a `stop()` of an app that never listened, or a server not in
  the Set, stops nothing (`lifecycle.spec.ts`: an unstarted fork stopped
  while another serves, two started forks stopped in either order, two
  `di()` over one Container, the plugin given twice, a stop before listen, a
  restart). Never dispose of a shared Container in a plain `onStop`.
  `init()` is the app's, before `listen()`, never in `onStart`, which is not
  awaited.
- **PostgreSQL in the specs.** `@softistx/alxia-operators`'s run against
  `$SQL_TEST_URL` (else the default of `@softistx/sql/testing`), one database per
  setup, with a role that may create databases. They fail, not skip, without it.
  CI starts one with `.github/actions/postgres`.
- **Redis in the specs.** `@softistx/alxia-redis`'s run against `$REDIS_URL`, or a
  `redis-server` from `$PATH` they start on a free port. CI runs a Redis
  service container and sets `REDIS_URL`. A spec never skips for want of
  Redis: it fails, saying so.

| Kept twice | Why |
| --- | --- |
| The HTTP attribute names, in `telemetry/src/attributes.ts` and `@nxgt/telemetry-hono`'s | importing them would depend on Hono; a server span from either must read the same in a dashboard. Change both together. One divergence, on purpose: alxia reads `url.scheme`, `server.address` and `server.port` from core's `originalUrl(ctx)`, so behind `alxia({ proxy: trustProxy(…) })` they are what a trusted proxy said, and the request's own otherwise; Hono's reads the request URL, and has no trusted-proxy notion to read from. `url.full` is recorded by neither |
| `bodyOf`, the permission guard's option types, the device cookie, in `janus/src/` and `@softistx/janus-hono` | the same refusals and cookies whichever server answers; importing them would depend on Hono. Change both together. One divergence, on purpose: alxia's guard infers what `load`, `subject` and `ctx` read beyond `BaseContext` from their annotated parameters (`SubjectCtx` and `CheckCtx` on `PermissionOptions` and `OptionsArgs`, defaulted to `BaseContext`), and `plugin()` refuses an app that does not give it, and refuses the guard on every app when one is annotated `any`. Hono's callbacks take its `Context`, whose variables a middleware cannot require of the app, and `app.use()` checks nothing, so the Hono types have no such parameters. Every other part of the types stays in step |
| The body watcher, `logger/src/body.ts` and `telemetry/src/body.ts`, with `body.spec.ts` beside each | both time a streamed body to its end (`settled`, `watched`), and neither depends on the other; the core exports no such helper, and exporting one would be a minor of `@softistx/alxia`, which moves every package's peer range. The two `body.ts` are byte for byte the same but for their first line, and the two specs are the same. Change both together |
| The replay store shape, `DpopReplayStore` in `clavix/src/dpop/replay-store.ts` and `RedisDpopReplayStore` in `redis/src/dpop-replay-store.ts` (`claim(key, ttlMs): Promise<boolean>`) | redis must not depend on clavix, nor clavix on redis; `clavix/src/dpop-types.spec.ts` holds a local copy of redis's type and checks both assign to each other, so a change to clavix's side fails that spec; a change to redis's side does not, and must update this copy by hand. Change both together. |
| The webhook store shapes, `DedupeStore` and `StatusOrderStore` in `clavix/src/webhooks/types.ts` and `RedisWebhookDedupeStore` and `RedisWebhookStatusOrderStore` in `redis/src/webhook-stores.ts` | redis must not depend on clavix, nor clavix on redis; `clavix/src/webhooks/redis-types.spec.ts` holds a local copy of redis's types and checks both assign to each other, so a change to clavix's side fails that spec; a change to redis's side does not, and must update this copy by hand. Change both together. |
| The slots of each middleware form — `aBound`, `bBound`, `handledBound`, `head`, `reads`, `excludes`, `tail`, `out`, `refuses` — written out in `RouteForm`, `RouteOptionsForm`, `SocketForm`, `SocketOptionsForm`, `OperationForm` and `UseForm` (`packages/core/src/app/*-forms.ts`, `route-middlewares.ts`, `route-options.ts`, `socket-options.ts`), each extending `FormSlots` for its shape alone, which `Ladder` and `Bare` (`ladder.ts`, its overloads 5 to 8 in `ladder-long.ts`) read through `Forms` (`forms.ts`); each middleware `mI` is a `Slot` (`forms.ts`) with its own inferred `FI`, and `refuses` is the mark `Taken` (`types/step.ts`) tests `FI` against: `use`'s, a builtin's, so a `validate`, a `responds` or a `compose` holding one meets the message as the parameter's whole type, the error's first line, and each form interface extends `TooMany` (`too-many.ts`), the overload a ninth middleware meets. `Ladder` checks each middleware against its form's `reads` with `Step` and `Missing` (`types/step.ts`), and `Rest` and `Guarded` (`forms.ts`) refuse by its arity the call that the other form of the same method takes (`excludes`: `'object'` on a form whose first middleware stands where the options form's options stand, `'function'` on the options form), so that TypeScript reports the one form that applies | inheriting the shared slots from a base interface costs each call an instantiation more: measured on core's `tsc`, the version with bases made 631k types, the written-out one 558k (2.37M instantiations before the shared ladder, 2.53M after). Change the `reads` of the route, options, socket, socket options and operation forms (`RouteReads`) together, the two route forms' `handledBound` and `tail` together, and the `excludes` of each pair of forms of one method together |
| `PEER_RANGES` in `create/src/versions.ts` and the peer ranges of `@softistx/alxia` (`typescript`), `@softistx/alxia-zod` (`zod`), `@softistx/alxia-graphql` (`graphql`, `@softistx/graxia`, `@softistx/graxia-graphiql`) and `@softistx/alxia-react-router` (`react-router`, `vite`, `@softistx/material`, `jose`) | the published `@softistx/alxia-create` cannot read its siblings' manifests, and holds a project's dependencies to these ranges. `versions.spec.ts` compares them: widening one of those peers fails there until `PEER_RANGES` is widened too, with a changeset for `@softistx/alxia-create` |
| React Router's official scaffold, in `create/templates/react-router/` and `examples/react-router` | both are `create-react-router`'s output committed as generated, plus the same alxia layer; the template is copied as it is, so a new project needs no network for its files and nothing to recognise. `create/src/templates/react-router.spec.ts` holds the template's `vite.config.ts`, `_bunfig.toml` and `Dockerfile` byte for byte to the example's `vite.config.ts`, `bunfig.toml` and `Dockerfile`; the regeneration script writes the example's `Dockerfile` over the scaffold's and gives the scaffold's `README.md` Bun's commands (`toBun`, which refuses an npm, npx, pnpm or yarn command it does not know), and `create/src/copy.spec.ts` refuses one in every stored template's README, `Dockerfile` or scripts. That pattern is kept twice, `OTHER_MANAGER` in the script and a copy in `copy.spec.ts`, since a package spec does not import from `scripts/`: change both together. When React Router ships a new major, once `@softistx/alxia-react-router`'s peer accepts it, regenerate the template with `bun scripts/regenerate-react-router-template.ts` (`bunx create-react-router@latest` with `--yes --no-install --no-git-init --no-agent-skills --no-motion`, then the layer), regenerate the example the same way, read both diffs, and add a patch changeset for `@softistx/alxia-create` |
| The projects' Biome setup: `create/templates/{minimal,api,graphql}/_biome.json`, `README.md` and `package.json` scripts, and `BIOME_CONFIG`, `BIOME_SCRIPTS` and `LINT_SECTION` in `scripts/templates/biome.ts`, which `scripts/regenerate-react-router-template.ts` writes into the `react-router` template | a template is files, and the regeneration script writes the scaffold from nothing. `templates.spec.ts` holds every template to the same `$schema`, `vcs`, `formatter`, `javascript` and `assist`, the same Biome scripts, the same `.vscode/settings.json`, and `@biomejs/biome` at the workspace's installed version; `scripts/templates/biome.spec.ts` holds the committed `_biome.json` to `BIOME_CONFIG`, and the `api` README to `LINT_SECTION` but for its lines on `dist/` and `verify`. `create/templates/biome.json` (`"root": false`) extends each `_biome.json`, so the root `biome ci` checks the templates by the union of their settings, and skips the `api` template's `src/generated/` as its `_biome.json` does (`!!**/src/generated` in both); each template's spec runs `bun run check:ci` on a generated project, by its own alone. Bumping the workspace's Biome fails `templates.spec.ts` until every template pins it, are formatted by it (the script for `react-router`) and pass. Change them together |
| The `Dockerfile` of `create/templates/{minimal,api,graphql}` | each template is stored files and the Dockerfile is the project's own, so it cannot import a shared one; they differ in the bundle's name (`dist/index.js`, `dist/server.js`) and a comment. `templates.spec.ts` holds each to a build stage on `oven/bun:1.5.0`, a final `oven/bun:1.5.0-alpine` stage that copies `dist/` from the build alone, and `bun --no-install`; the `react-router` one is a variant over `build/`. Change them together |
| alxia's 400, as `ValidationErrorBody` in `core/src/app/refusal.ts` and as the `ValidationError` schema of `create/templates/api/openapi.yaml` | the spec-first `api` template declares the refusal alxia answers with, so a client generated from its document reads it, and `@softistx/openapi-codegen`'s `validationErrors`, which would declare `@nxgt/openapi-hono`'s, is off. `responds` checks every reply with a declared status, a refusal's included: a body that drifts from the spec is a 500, which the template spec's 400 test catches. Change both together |
| `@softistx/openapi-codegen`'s version, in `create/templates/api/package.json` (exact) and `create/package.json`'s devDependencies, and the committed `create/templates/api/src/generated/`; likewise `@graphql-codegen/cli`, `typescript` and `typescript-resolvers`, and `create/templates/graphql/src/generated/` | the templates' generated files are those versions' output; `templates/api.spec.ts` and `templates/graphql.spec.ts` hold the versions equal to the installed ones and run `bun run generate --check` on a copy. A bump (`nxgt:outdated` lists it) moves both, runs `bun run generate` in the template, reads the diff, and adds a patch changeset for `@softistx/alxia-create` |
| `@nxgt/httpyz` and `@nxgt/openapi-httpyz`'s ranges, in `create/templates/api/package.json` and `create/package.json`'s devDependencies | the template is stored files, so a new project installs the first, while the workspace resolves the second for the specs and the template's `src/app.spec.ts` that `templates/api.spec.ts` runs. `templates/api.spec.ts` holds the two equal, so the client the specs run is the one a new project gets. A bump (`nxgt:outdated` lists it) moves both, runs `bun run verify:templates`, and adds a patch changeset for `@softistx/alxia-create` |
| The `_FILE` secret reading, in `react-router/src/oidc/env.ts` (`secret`) and `env/src/file.ts` (`@softistx/alxia-env`) | the `/oidc` subpath imports `react-router` and `jose` only (`oidc/boundary.spec.ts`), so it cannot import `@softistx/alxia-env`, and the env package reads with `node:fs` where `/oidc` reads through `Bun.file`. Both refuse a file that group or others can read (`mode & 0o077`), trim the content and name the variable it came from, refuse a value with whitespace inside and never print the path. Change both together |
| `LazyScope` (`di/src/lazy-scope.ts`) and the `di` middleware's Scope handling — created on the first `resolve`, the outer `scope` given back after a nested `di`, disposal after `next` with `onDisposeError` — in `@softistx/alxia-di` and `@nxgt/di-hono` | the same Scope per request whichever server answers; importing `@nxgt/di-hono` would depend on Hono. `lazy-scope.ts` is the same file but for one comment. One divergence, on purpose: `expose` here reads `scope` from the context, which the types require before it, where Hono's finds its own `di`'s Scope in a `WeakMap`, since Hono's types cannot see middleware order. Which Scope a `di` owns is kept on the context, under a symbol key that core's `{ ...ctx }` copies carry (`requests.spec.ts`), in a Map replaced on each entry and never mutated, since a 405's owners share whatever object their copies hold, never keyed on the `Request`, which may be fetched twice, even at once: Hono's equivalent is its per-fetch `Context`. Change both together |
| `scripts/check-nxgt-versions.ts`, its spec and `.github/workflows/nxgt-versions.yml`, here and in nxgt-data (itself from nxgt-janus) | each repository releases on its own, and this one's check reads no `examples/`. What differs here: the manifests come from `readManifests()` (`packages/*` alone), `latest` from `latestOnRegistry()`, each line names the peer range and whether it admits `latest`, and the issue asks for a changeset; `folderOf` and `manifestOf` are nxgt-data's alone. A fix to the check or the workflow belongs in every copy |
| `scripts/verify-artifacts.ts` and `scripts/artifacts/`, here and in nxgt-http, nxgt-data, nxgt-janus and nxgt-core | the skeleton is nxgt-http's, and each repository releases on its own. `emit.ts`, the declaration-emit stage, started here (#87); softistx/nxgt-http#98, softistx/nxgt-data#146, softistx/nxgt-janus#186 and softistx/nxgt-core#173 port it in, so the copies are in step once they land, with the same `emit.spec.ts`, the injectable tsc run and Bun's types, which this copy took back from them. The `#!` skip in `imports.ts` (#79) is in nxgt-data's copy (softistx/nxgt-data#146) and nxgt-http's (softistx/nxgt-http#97); nxgt-janus and nxgt-core have no `imports.ts`. `testCodeProblems` in `tarball.ts` skips a `templates/` folder here only: `@softistx/alxia-create`'s `api` template ships the project's own `src/app.spec.ts`, and no other repository ships templates. A check added to one copy belongs in the others |

## The build

Every package is built by the root `build.ts`: JavaScript from `Bun.build`
with `packages: 'external'`, and the declarations from the same call,
`dts: true`: one `.d.ts` per source file the entry points reach, type checked
against the package's `tsconfig.json`, its relative imports given the `.js`
Node needs (`tsc` emitted them without one, and every re-export was lost
under `nodenext`). `build.ts` refuses an extensionless one, copies the
hand-written `.d.ts`, removes the `.aot.ts` files `dts` also writes, and
prunes what it did not write. There are no declaration maps. `typescript`
stays installed for the typecheck and the editors. Entry points are declared under `alxia.entrypoints`,
each with a matching key in `exports`, or, for a bin, in `bin`: its entry
starts with `#!/usr/bin/env bun`, `build.ts` refuses a bin with no `#!`
line and makes it executable, and `verify:artifacts` runs it from the
installed tarball with `--help`.

- **Build before typecheck and tests**: `exports` points at `dist/`.
  `bun run build`, `typecheck` and `test` go through `scripts/workspace.ts`,
  which runs a package only after every sibling it names in any dependency
  field: `bun run --filter` started dependents beside their dependencies.
- **`@softistx/alxia-react-router`'s specs build a React Router app.** They run
  `react-router build` on `packages/react-router/fixture` (about a second)
  and import the package by its published name, its `dist/`, not `./index`:
  the fixture's build imports it so, and a spec holding the source would
  set an `alxiaContext` its loaders never read. The `/vite` specs start
  Vite in process and build with the plugin on copies of the fixture,
  `packages/react-router/.fixture-*`, gitignored and removed after, with
  its `app/server.ts` and, for the default server, without it; a build
  runs with `NODE_ENV=production`, since `bun test` sets `test`.
- **A build that exits 0 is not evidence the artifact loads.**
  `bun run verify:artifacts` packs, installs and imports every package.
  It also emits the declarations of each package's `test/declarations/*.ts`
  against the install, with this repository's `@types/bun`
  (`scripts/artifacts/emit.ts`): a type an exported app's `.d.ts` must name
  and the entry does not export fails there with TS2883, and nowhere else,
  since inside the workspace a package resolves to its own folder and tsc
  names the type by a relative path. The fixtures are emitted under
  `bundler` and `nodenext`, and a consumer of every declared subpath is then
  type-checked with `skipLibCheck: false` under both
  (`scripts/artifacts/consumer.ts`), failing on the errors of `@softistx`
  packages only. What another repository's `@softistx` package breaks under
  `nodenext` is listed, each with its issue, in
  `scripts/artifacts/upstream.ts`; the entry goes once a fixed version is
  taken. A builder that adds a type to an app's
  type gets a case there. `emit.spec.ts` covers the stage without a pack,
  through a fake tsc.

## CI

`.github/workflows/ci.yml` runs ONE job on every pull request (owner's rule
of 2026-11-05, "CI stays light": the single runner queued five jobs of about
12 minutes each, and `ci` timed out inside "Run tests"):

- **CI**, the required one: Biome, build (every package, about 6 s),
  typecheck, tests, `check:docs` and the changeset check, on the lockfile's
  toolchain — the first alternative of each peer range (`typescript: ^6.0.3
  || ^7.0.0` installs 6), except the `@nxgt/*` peers, whose devDependencies
  are bumped to npm `latest`, the top of the range, when `nxgt:outdated`
  reports them behind. Typecheck and tests take `--since=origin/<base>`:
  `scripts/workspace.ts` runs only the packages `git diff --name-only
  <ref>...HEAD` touches and every package that needs one of them, transitively
  (`affected`, spec'd in `workspace.spec.ts`; the `examples/` depend on the
  packages by name, so they follow). A changed file outside `packages/` and
  `examples/` that is not docs, a changeset or a note (`bun.lock`, the root
  `package.json`, `tsconfig*`, `biome.json`, `build.ts`, `bunfig.toml`,
  `.github/`, `scripts/`) runs every package. Bun's install cache
  (`~/.bun/install/cache`, keyed on `bun.lock`) is restored by the `setup`
  action. Locally `bun run typecheck` and `bun run test` still run everything.

`.github/workflows/nightly.yml` runs the rest every night on `develop`
(`schedule`, 07:23 UTC) and on `workflow_dispatch`, never on a pull request:

- **Artifacts**: `bun run verify:artifacts` (about 50 s: it packs every
  package and installs it as a consumer). It also runs before each publish.
  It is also the job that **saves Bun's install cache on `develop`**: with CI
  on pull requests only, a pull request restores caches from its own branch
  and from `develop` alone, so without this every run installs cold (5 min of
  Setup measured on a CI runner). After a merge that changes `bun.lock`, dispatch
  Nightly on `develop` to warm it before the next night.
- **Newest peers**: `scripts/newest-peers.ts` pins each peer to the last
  alternative of its range, then the same build, typecheck, tests and
  `verify:artifacts`. Widening a range is all it takes for this to test it.
- **Floor peers**: `scripts/floor-peers.ts` pins each `@nxgt/*` peer to its
  floor, the lowest published version its range admits, in either form
  (`||` alternatives or `>=a <b`), in every package that installs it, then
  the same build, typecheck, tests and `verify:artifacts`. The lock and the
  weekly `nxgt-versions` check hold the top of those ranges. The `@softistx/graxia*`
  peers (`@softistx/graxia` `^0.16.0 || ^0.17.0`, `@softistx/graxia-graphiql` `^0.4.0`) are floored the
  same way, in one list of scopes (`@nxgt/`, `@softistx/graxia`) with no per-package
  case. Informational like its siblings; never commit what it writes.
- **Newest majors**: `scripts/newest-majors.ts` pins each widened peer to
  npm's `latest`, without `bun.lock`, then build, typecheck and
  `verify:artifacts`, no tests. It tries a new major before any range
  accepts it, and warns when no range accepts it yet: the signal to widen,
  after which Newest peers runs the specs on it.

- **Templates**: `bun run verify:templates` (`scripts/verify-templates.ts`)
  packs every package, serves the tarballs from a registry on localhost
  that passes every other request to npm's (`scripts/templates/registry.ts`),
  and runs `bunx @softistx/alxia-create` against it, with an empty Bun cache, for each
  template (`scripts/templates/checks.ts`): the project installs this
  checkout's packages, then its `typecheck` and `build` run (the `minimal`,
  `api` and `graphql` templates' `verify` in place of `typecheck`:
  `generate --check` for the last two, `check:ci`, `typecheck`, `test`), and
  its `bun run start` answers (`GET /` 200, `POST /todos` 201, then `/health`,
  `/docs` and `/docs/openapi.json` 200 under `API_KEY` and `API_DOCS=true`,
  `POST /graphql` `{ __typename }` 200 then `/health` 200, `GET /` 200 and one `/assets/*.js` it names 200). It also runs
  `bunx @softistx/alxia-create --help`, and checks `@softistx/alxia-create`'s tarball holds
  each template's files, `gitignore` and `_bunfig.toml` included. Then it
  builds each project's `Dockerfile` and expects the same answer from the
  container (`scripts/templates/docker.ts`, which logs the image's size):
  `bun.lock` is pointed at the
  registry as `host.docker.internal`, mapped by `--add-host` on Linux. With
  no Docker daemon it skips that step locally and fails on CI (`CI` set). It
  needs the network: every non-alxia dependency comes from npm, at the
  newest versions `@softistx/alxia-create` resolves. A few minutes measured
  locally, most of it the four image builds; kept out of `bun run test`.

- **Cloudflare ranges**: `bun scripts/check-cloudflare-ranges.ts` compares
  `cloudflareRanges` with cloudflare.com/ips-v4 and /ips-v6 and installs
  nothing. Red means update the constant and its date
  (`packages/core/src/request/cloudflare-ranges.ts`); exit 2 is a failed fetch,
  not drift.

The other four nightly jobs install versions `bun.lock` does not hold (Newest
majors and Templates drop it), so an upstream release can turn them red with no
change here, and they only restore Bun's cache (`save-cache: false` on the
`setup` action), never save it. They are informational: read them, never make
them required, and a pull request that widens a peer range runs
`bun scripts/newest-peers.ts` locally (or dispatches Nightly on its branch).
`newest-peers.ts`, `floor-peers.ts` and `newest-majors.ts`
rewrite manifests in place; never commit what they write.

`.github/workflows/nxgt-versions.yml` runs one more, every Monday and on
`workflow_dispatch`, not on pull requests:

- **nxgt versions**: `bun run nxgt:outdated`
  (`scripts/check-nxgt-versions.ts`, spec'd beside it) lists each `@nxgt/*` and
  `@softistx/*` devDependency of `packages/*` (the workspace's own
  `@softistx/alxia*` excluded) whose locked version is behind npm's
  `latest`, and whether its peer range admits that release (`^0.3.1` does
  not admit `0.4.0`: the bump widens it). Exit 0 when all are current, 1
  when something is behind, 2 when the registry did not answer, which is
  never read as "current". Something behind opens the issue *@nxgt/\*
  devDependencies behind npm latest*, or updates the one open, and fails the
  run; a later run with nothing behind closes it. The job's `permissions`
  are `contents: read` and `issues: write`, nothing more. The bump is a pull
  request like any other: the devDependency, the peer range when it must
  widen, `bun.lock`, and a changeset, since it is a change under
  `packages/`. Not Dependabot, though its Bun updater reads this
  `lockfileVersion` 1 lock: it would bump the devDependency alone, where a
  `^0.x` peer must widen with it and a changeset must come along, and it
  stops reading the lock the day it is rewritten as version 2, as
  nxgt-data's already is.

## TypeScript

`tsconfig.base.json` is strict past `strict`: `exactOptionalPropertyTypes`,
`noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature`,
`noUnusedLocals` and the rest. An app's own tsconfig may hold any of them,
so the published declarations must compile under all of them. Only
`scripts/`, copied from nxgt-http, relaxes two.

- **`tsc` stays; `bun check` (Bun 1.4.3) replaces none of it.** Measured on
  every tsconfig the typecheck covers plus the `test/register` and
  `test/messages` programs (38 projects, from a clean build): the same
  error lines, planted or real (10 seeded errors in `core`, TS2322, TS2345,
  TS6133, TS2339, TS4111, TS2304), 0.1-0.4 s against 0.5-1.5 s (`core` 6.0 s
  with tsc, 0.4 s with `bun check`). What rules it out: it embeds TypeScript
  6.0.3, so the Newest peers and Newest majors jobs (TypeScript 7) would lose
  their coverage; the root `check` script (Biome) shadows
  it in `scripts/`, which has no `package.json` of its own, so that project
  is reachable only from outside the repository; it exits 1 where `tsc`
  exits 2 and appends a `Found N errors` summary, and the specs that read
  `tsc`'s output (`register.spec.ts`, `create/test/project.ts`) run
  `bun --bun tsc`, which `bun check` is not. There is no `bun tsc`: it runs
  `node_modules`' tsc. `bun check` emits nothing: the declarations come from
  `Bun.build({ dts: true })` in `build.ts`. Bun 1.5 changes the first reason
  (it follows TypeScript 7.1): switching the typecheck is still to be
  measured again.
- **No floating promise.** `bun run lint:promises` (part of `lint`, a CI step)
  refuses a promise nobody awaits: `await` it, or `void` it when it is meant
  to run on its own.

## Releasing

Changesets, independent versions. A change under `packages/` needs one.
`scripts/publish.ts` publishes a package after every sibling it names in
any dependency field, devDependencies included: `@softistx/alxia-create` writes the
versions of its devDependencies into the projects it makes, which `bun
publish` turns from `workspace:^` into `^<version>`, so those must be on
the registry first. They are fixed when it is published: a release of
`@softistx/alxia` alone leaves new projects on the previous range, so a minor
of `core`, `openapi` or `react-router` that new projects should get comes
with a patch changeset for `@softistx/alxia-create`. `publish.ts` skips a version
the registry already has, so a name taken over from a retired package
starts above that package's last version: `@alxia/openapi`, formerly
`@alxia/openapi-routes`, was set to 0.3.0, the retired package's last, and
its first release under the name is the minor after it, 0.4.0. `npm
deprecate` of the retired `@alxia/client` waits for the owner, and names the
retired range alone; the moved `@alxia/*` names, and the retired `@alxia/openapi-routes` (one hop to
`@softistx/alxia-openapi`), are deprecated by the publish run. npm can take minutes to serve a
version just published while `@softistx/alxia-create` is already visible: it then
writes the newest release of the same minor, whose `^` range still takes
the new one.
Merging to `develop` opens a "Version packages" PR; merging it publishes
nothing (see "Publishing" below). @softistx/* is public on npmjs, like `@softistx/alxia*`: `bun install` needs no token (an optional `NPM_SOFTISTX_READ_TOKEN` in `bunfig.toml` is ignored when unset), and publishing reads `NPM_TOKEN`. Floor,
newest checks are scoped to `@nxgt/*` and skip it (the janus floor is its lock's version); `nxgt:outdated` tracks `@softistx/*` too. Registry configuration lives in
`bunfig.toml`, never in `.npmrc`; publishing reads `$NPM_TOKEN`. Every
package is MIT-licensed and public on npm, with its own copy of `LICENSE`.

### Publishing

Publishing runs in CI only, in `.github/workflows/publish.yml` (a `v*` or
`<pkg>@<ver>` tag, a published GitHub release, or `workflow_dispatch`), with
the org secret `NPM_TOKEN` and no `environment: npm`. `release.yml` only opens
the Version PR. A release: merge the Version PR, then from an up-to-date
`develop` run `bunx changeset tag && git push --follow-tags` with your own
credentials (a tag pushed by `GITHUB_TOKEN` triggers nothing). GitHub fires
no push event when more than 3 tags are pushed at once, and a release makes
one tag per package: if no `Publish` run starts, run
`gh workflow run publish.yml --ref develop`. Then check each
version on npm. `scripts/publish.ts` skips versions already there, so a re-run
is safe. Never publish locally: the global rules forbid it too, and no npm token is
kept on the laptop.

After the publish, the same run deprecates the old `@alxia/*` names
(`scripts/deprecate-moved.ts`, `moved to <new name>`): idempotent, never
before the new name is live (it polls npm for up to 5 minutes), never a
`@softistx/*` name, and a failure there only warns. The `MOVED` list holds
the 29 pairs plus the retired `@alxia/openapi-routes`; a package added later is not on it, since it never had an old
name. The guide for consumers is `packages/core/docs/guide/migrating-from-alxia-scope.md`.

## The plugin for apps

`plugins/alxia/` serves the applications that *use* the packages, not the work
on this repository. It holds the skill `use-alxia` (the index: which package
for which need, the peers, the contract), its generated
`references/packages.md`, and the agent `alxia-upgrade-assistant` (upgrades an
app from the CHANGELOG and `@softistx/alxia`'s upgrading guide). An app installs it
from the softistx/plugins catalogue, which lists it through
`{"source":"git-subdir","url":"softistx/alxia","path":"plugins/alxia"}`. The
plugin has no `version`: it follows the commits. The repository is not a
marketplace, and `plugins/` is not a package folder.

**The rule: a PR that changes a package's public surface (an API, an export, a
peer, an error) updates its docs and this plugin in the same PR.**

- The skill points at the docs the packages ship (`node_modules/@softistx/alxia-<pkg>/README.md`,
  `docs/...`) and never copies them. After a change to a package or to a page
  of its `docs/`, run `bun run plugins:index`, which regenerates
  `references/packages.md` (`scripts/plugin-index.ts`); `bun test ./scripts/`
  runs `scripts/plugin-manifests.spec.ts`, which fails when it is stale.
- A new package, subpath or peer is a row of the skill's table; a breaking
  change is an entry of the package's CHANGELOG and, for core, of
  `docs/upgrading.md`, where the upgrade agent finds it.
- A guide whose frontmatter says `index: false` stays out of the index.
- The plugin carries no `version` in `plugin.json`.

## Conventions

- Biome, with tabs and single quotes. `./node_modules/.bin/biome check --write`
  before committing; `bunx biome ci` must pass. The templates under
  `packages/create/templates/` are in their projects' style, spaces and
  double quotes, from their own `_biome.json`, which
  `packages/create/templates/biome.json` extends. Biome stays on 2.5 (owner,
  2026-10-22: 2.6 also formats Markdown and YAML, the CHANGELOGs included):
  the root pins `~2.5`, so a lockfile refresh never pulls 2.6 in.
- Commit messages and PR titles: Conventional Commits, `type(scope)!:
  lowercase description`, as the owner's global rules have it (since
  2026-10-22). The scope is the package (`janus`, `create`) or the area
  (`scripts`, `ci`, `release`); `test` is specs and fixtures alone, no change
  a consumer sees.
- Dockerfiles build, and the final image holds the build output, not
  `node_modules`: a build stage runs `bun run build`, and the last stage
  copies its output alone, on `oven/bun:1.5.0-alpine` (the build stages stay
  on `oven/bun:1.5.0`). `create/src/copy.spec.ts` checks every template's.
- Bun is the package manager in every command, doc, template, Dockerfile
  and script: `bun install`, `bun run`, `bunx`, `oven/bun`,
  unless an exception is stated. The one documented exception: `npx
  @softistx/alxia-create` also works, and is shown after `bunx @softistx/alxia-create`.
- Imports carry no extension. Specs live next to the code they test, files
  are organised in folders by role.
- A package's `README.md` is its npm page: by section, a copy-paste example
  each, and an **API** table of every export.
- A package's `docs/`, where it has one, is the long version, listed in
  `files` so it ships: `README.md` (an index of the pages), a guide
  (`guide/<area>.md` for a large package, a single `guide.md` for a small
  one), `troubleshooting.md` (one entry per error, headed by its exact
  message, or by its symptom for a trap that prints none) and `roadmap.md`.
  The README ends with a **Documentation** section linking them by full
  GitHub URL on `develop`, since npm does not resolve relative links.
- The repository's own `docs/` is for what no one package owns, and does not
  ship: `start.md` ("Start in 5 minutes"), `recipes/` (one task per page: the
  problem, one complete runnable example, links to the reference) and
  `design/`. A recipe is a task across packages; what one package does
  belongs in that package's `docs/`, which ships. A package's README links a
  recipe by its full GitHub URL on `develop`, as it links its own docs.
  `bun run check:docs` (CI runs it after the build) fails on a broken
  relative link or anchor in any Markdown file (`scripts/docs-links.ts`, which
  also follows this repository's own GitHub URLs) and type-checks, and runs
  where there is a spec, the code of the README, `start.md` and the recipes
  (`scripts/docs-snippets.ts`); every other doc — each package's README and
  `docs/**`, `docs/design` — has each fence without a `// file:` marker
  parsed as a fragment, its `@softistx/alxia*` imports checked against the built
  declarations, and a trailing comment that swallows a chained call flagged
  (`scripts/docs-snippets/docs.ts`, `syntax.ts`). A fence there begins with `// file: <path>`
  (`# file:` in YAML), and the fences of one page are the files of one
  project; `ts excerpt` shows lines of such a file or of a template, each of
  which must exist, and `ts no-check` is for what is not a program. A recipe
  that needs a Redis skips its spec without `REDIS_URL`.
