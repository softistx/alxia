# Troubleshooting

Each entry is headed by the text you see: an error thrown at startup or in
a loader, a message React Router or the browser prints, or an error from
`tsc`. Paths, route ids and types in a message are the app's own, written
`…` below. A trap that prints nothing is under [Traps](#traps), by symptom.

**Thrown or printed**

- [`GET https://registry.npmjs.org/@softistx/… - 401`, or `404` on a `@softistx` package](#get-httpsregistrynpmjsorgsoftistx---401-or-404-on-a-softistx-package)
- [`docs/flows/…: <what is wrong with the front-matter>`](#docsflows-what-is-wrong-with-the-front-matter)
- [`The OIDC environment is not usable:` (`/oidc`)](#the-oidc-environment-is-not-usable-oidc)
- [`TypeError: callbackRoute(): errorPath must be a path of this site with no query or fragment, starting with a single "/"; got ….` (`/oidc`)](#typeerror-callbackroute-errorpath-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got--oidc)
- [`TypeError: signOutRoute(): redirectTo must be a path of this site, starting with a single "/"; got ….` (`/oidc`)](#typeerror-signoutroute-redirectto-must-be-a-path-of-this-site-starting-with-a-single--got--oidc)
- [`TypeError: oidcClient(): refreshFlightMs must be a finite number of milliseconds, from 0 to 2147483647.` (`/oidc`)](#typeerror-oidcclient-refreshflightms-must-be-a-finite-number-of-milliseconds-from-0-to-2147483647-oidc)
- [`TypeError: oidcClient(): issuerTimeoutMs must be a number of milliseconds, above 0 and up to 2147483647.` (`/oidc`)](#typeerror-oidcclient-issuertimeoutms-must-be-a-number-of-milliseconds-above-0-and-up-to-2147483647-oidc)
- [`A prefetch never refreshes the session: the request that follows does.` (`/oidc`)](#a-prefetch-never-refreshes-the-session-the-request-that-follows-does-oidc)
- [`TypeError: oidc.refresh(): the user was not returned by this client.` (`/oidc`)](#typeerror-oidcrefresh-the-user-was-not-returned-by-this-client-oidc)
- [`The returned state is not the one this sign-in sent.` and the other `OidcError` messages (`/oidc`)](#the-returned-state-is-not-the-one-this-sign-in-sent-and-the-other-oidcerror-messages-oidc)
- [`capture file x.1440.light.webp is missing from docs/flows/captures/`](#capture-file-x1440lightwebp-is-missing-from-docsflowscaptures)
- [`route "x" is covered by no flow: …`](#route-x-is-covered-by-no-flow-cite-it-in-a-flows-routes-or-add-it-to-the-ignore-list)
- [`…: cites route "x", which is not in the route config`](#-cites-route-x-which-is-not-in-the-route-config)
- [`ignore "x" matches no route`](#ignore-x-matches-no-route)
- [`…: the default export must be the route config (an array)`](#-the-default-export-must-be-the-route-config-an-array)
- [`alxia-react-router: … is running on Node, and alxia's server runs on Bun. …`](#alxia-react-router--is-running-on-node-and-alxias-server-runs-on-bun-)
- [`alxia-react-router: react-router build with a service worker is running on Node, and the worker is bundled by Bun.build`](#alxia-react-router-react-router-build-with-a-service-worker-is-running-on-node-and-the-worker-is-bundled-by-bunbuild)
- [`ReferenceError: Bun is not defined`](#referenceerror-bun-is-not-defined)
- [`alxiaOf(): this request has no alxia context. …`](#alxiaof-this-request-has-no-alxia-context-)
- [`TypeError: undefined is not an object (evaluating 'context.alxia.user')`](#typeerror-undefined-is-not-an-object-evaluating-contextalxiauser)
- [`Error: No value found for context`](#error-no-value-found-for-context)
- [`alxia-react-router: … must export createServer() from @softistx/alxia-react-router as its default export: …`](#alxia-react-router--must-export-createserver-from-softistxalxia-react-router-as-its-default-export-)
- [`alxia-react-router: the entry … does not exist. …`](#alxia-react-router-the-entry--does-not-exist-)
- [`alxia-react-router: the worker … does not exist. …`](#alxia-react-router-the-worker--does-not-exist-)
- [`alxia-react-router: React Router's Vite plugin is not in this config. …`](#alxia-react-router-react-routers-vite-plugin-is-not-in-this-config-)
- [`alxia-react-router: serverBundles splits React Router's server build in several, and alxia serves one. …`](#alxia-react-router-serverbundles-splits-react-routers-server-build-in-several-and-alxia-serves-one-)
- [`alxia-react-router: Vite's ssr environment does not run modules in this process, so the server cannot be loaded.`](#alxia-react-router-vites-ssr-environment-does-not-run-modules-in-this-process-so-the-server-cannot-be-loaded)
- [`alxia-react-router: a WebSocket upgrade failed: …`](#alxia-react-router-a-websocket-upgrade-failed-)
- [`The React Router Vite plugin requires the use of a Vite config file`](#the-react-router-vite-plugin-requires-the-use-of-a-vite-config-file)
- [`No route matches URL "/assets/…"`](#no-route-matches-url-assets)
- [``You made a POST request to "/" but did not provide an `action` for route "root", so there is no way to handle the request.``](#you-made-a-post-request-to--but-did-not-provide-an-action-for-route-root-so-there-is-no-way-to-handle-the-request)
- [`Invalid Android package name "…"` (`/twa`)](#invalid-android-package-name--twa)
- [`Invalid SHA-256 fingerprint "…"` (`/twa`)](#invalid-sha-256-fingerprint--twa)
- [`assetLinks needs at least one SHA-256 certificate fingerprint.` (`/twa`)](#assetlinks-needs-at-least-one-sha-256-certificate-fingerprint-twa)
- [The URL bar shows in the TWA (`/twa`)](#the-url-bar-shows-in-the-twa-twa)
- [`alxia-react-router twa: The config file … does not exist.`](#alxia-react-router-twa-the-config-file--does-not-exist)
- [`alxia-react-router twa: twa.config.json: "…" must be …`](#alxia-react-router-twa-twaconfigjson--must-be-)
- [`alxia-react-router twa: The keystore … has mode …: it must be owner only`](#alxia-react-router-twa-the-keystore--has-mode--it-must-be-owner-only)
- [`alxia-react-router twa: The web manifest has no 512x512 icon for the "any" purpose: …`](#alxia-react-router-twa-the-web-manifest-has-no-512x512-icon-for-the-any-purpose-)
- [`alxia-react-router twa: Bubblewrap update failed (exit …)`](#alxia-react-router-twa-bubblewrap-update-failed-exit-)
- [`alxia-react-router twa: Could not start …`](#alxia-react-router-twa-could-not-start-)
- [`alxia-react-router twa: keytool could not read the key "…"`](#alxia-react-router-twa-keytool-could-not-read-the-key-)
- [`TypeError: reactRouter(): client is …, which is not a directory. …`](#typeerror-reactrouter-client-is--which-is-not-a-directory-)
- [`TypeError: reactRouter(): … cannot be served at a path of its own name; rename it. …`](#typeerror-reactrouter--cannot-be-served-at-a-path-of-its-own-name-rename-it-)
- [The client's files are served uncompressed](#the-clients-files-are-served-uncompressed)
- [`Refused to execute inline script because it violates the following Content Security Policy directive: "default-src 'none'"`](#refused-to-execute-inline-script-because-it-violates-the-following-content-security-policy-directive-default-src-none)
- [`Refused to execute inline script because it violates the following Content Security Policy directive: "script-src 'self' 'nonce-…'"`](#refused-to-execute-inline-script-because-it-violates-the-following-content-security-policy-directive-script-src-self-nonce-)
- [`A tree hydrated but some attributes of the server rendered HTML didn't match the client properties`](#a-tree-hydrated-but-some-attributes-of-the-server-rendered-html-didnt-match-the-client-properties)
- [`A tree hydrated but some attributes of the server rendered HTML didn't match the client properties` on a `<style>` with a `nonce`](#a-tree-hydrated-but-some-attributes-of-the-server-rendered-html-didnt-match-the-client-properties-on-a-style-with-a-nonce)
- [`useNonce()` is undefined on the server](#usenonce-is-undefined-on-the-server)
- [`TypeError: InlineScript(): the code contains "</script" or "<!--", which ends or confuses the script element; escape it, such as "<\/script" inside a string`](#typeerror-inlinescript-the-code-contains-script-or----which-ends-or-confuses-the-script-element-escape-it-such-as-script-inside-a-string)
- [`TypeError: createPageLanguage(): the fallback … is not one of the languages; got ….`](#typeerror-createpagelanguage-the-fallback--is-not-one-of-the-languages-got-)
- [`TypeError: signInFlow(): a second factor needs both the challenge cookie (sessionCookies({ challenge })) and attemptsLeft; without one, give neither.`](#typeerror-signinflow-a-second-factor-needs-both-the-challenge-cookie-sessioncookies-challenge--and-attemptsleft-without-one-give-neither)
- [The error page shows in the fallback language](#the-error-page-shows-in-the-fallback-language)
- [`Error: You must render this element inside a <HydratedRouter> element`](#error-you-must-render-this-element-inside-a-hydratedrouter-element)
- [`alxia-react-router: … already exists, and reveal leaves it as it is. Run alxia-react-router reveal --force to overwrite it.`](#alxia-react-router--already-exists-and-reveal-leaves-it-as-it-is-run-alxia-react-router-reveal---force-to-overwrite-it)
- [`alxia-react-router: no vite.config.ts in …. Run reveal from the app's root, beside vite.config.ts.`](#alxia-react-router-no-viteconfigts-in--run-reveal-from-the-apps-root-beside-viteconfigts)
- [`alxia-react-router: … gives alxia() an entry reveal cannot read. …`](#alxia-react-router--gives-alxia-an-entry-reveal-cannot-read-)
- [`alxia-react-router: … computes appDirectory, which reveal cannot read. …`](#alxia-react-router--computes-appdirectory-which-reveal-cannot-read-)
- [`alxia-react-router: unknown command ….`](#alxia-react-router-unknown-command-)
- [`alxia-react-router: unknown option … for reveal.`](#alxia-react-router-unknown-option--for-reveal)
- [`error: GET https://registry.npmjs.org/alxia-react-router - 404`](#error-get-httpsregistrynpmjsorgalxia-react-router---404)
- [`alxia-react-router: build/server/index.js does not exist. Run react-router build before vite preview.`](#alxia-react-router-buildserverindexjs-does-not-exist-run-react-router-build-before-vite-preview)
- [`alxia-react-router: build/server/index.js is not alxia's server: its default export has no fetch. …`](#alxia-react-router-buildserverindexjs-is-not-alxias-server-its-default-export-has-no-fetch-)
- [`warn: incorrect peer dependency "typescript@5.9.3"`](#warn-incorrect-peer-dependency-typescript593)
- [`Module "…" has been externalized for browser compatibility, imported by "…"`](#module--has-been-externalized-for-browser-compatibility-imported-by-)
- [`error: lockfile had changes, but lockfile is frozen`](#error-lockfile-had-changes-but-lockfile-is-frozen)
- [`EACCES: permission denied, open '/app/…'`](#eacces-permission-denied-open-app)
- [`error: Cannot find package '…' from '/app/build/server/index.js'`](#error-cannot-find-package--from-appbuildserverindexjs)
- [`TypeError: defineWorkerContract(): cachePrefix must be a non-empty name, …`](#typeerror-defineworkercontract-cacheprefix-must-be-a-non-empty-name-)
- [`TypeError: defineWorkerContract(): cacheVersion must be a non-empty name without '-', …`](#typeerror-defineworkercontract-cacheversion-must-be-a-non-empty-name-without---)
- [`parseBrowserManifest(): not React Router's browser manifest …`](#parsebrowsermanifest-not-react-routers-browser-manifest-)
- [`error: Cannot find package 'react' from '…/@softistx/alxia-react-router/dist/pwa/react/index.js'`](#error-cannot-find-package-react-from-softistxalxia-react-routerdistpwareactindexjs)
- [`usePushSubscription: no service worker is registered; register the service worker first`](#usepushsubscription-no-service-worker-is-registered-register-the-service-worker-first)
- [`error: Cannot find package 'isbot' from '…/@softistx/alxia-react-router/dist/entry/index.js'`](#error-cannot-find-package-isbot-from-softistxalxia-react-routerdistentryindexjs)
- [`error: Cannot find package '@softistx/alxia-proxy' from '…/@softistx/alxia-react-router/dist/mcp/index.js'`](#error-cannot-find-package-softistxalxia-proxy-from-softistxalxia-react-routerdistmcpindexjs)
- [`TypeError: proxy(): the target must be an absolute URL, http:// or https://; got "…"`](#typeerror-proxy-the-target-must-be-an-absolute-url-http-or-https-got-)
- [`TypeError: proxy(): timeout must be a number of milliseconds above 0; got …`](#typeerror-proxy-timeout-must-be-a-number-of-milliseconds-above-0-got-)
- [`TypeError: mcpRelay: consent.path must start with "/"` or `consent.origin must be an http(s) origin`](#typeerror-mcprelay-consentpath-must-start-with--or-consentorigin-must-be-an-https-origin)
- [An MCP or OAuth request answers 502](#an-mcp-or-oauth-request-answers-502)
- [An MCP or OAuth request answers 413](#an-mcp-or-oauth-request-answers-413)
- [An MCP or OAuth request answers 504](#an-mcp-or-oauth-request-answers-504)
- [The API sees the proxy's address for every MCP client](#the-api-sees-the-proxys-address-for-every-mcp-client)
- [`403 {"error":"proxy_secret_required"}` on `/mcp` or `/oauth/token` of the API](#403-errorproxy_secret_required-on-mcp-or-oauthtoken-of-the-api)
- [Approving a consent request answers 400 `Bad consent request`](#approving-a-consent-request-answers-400-bad-consent-request)
- [Every consent request shows the expired state with `requireBinding`](#every-consent-request-shows-the-expired-state-with-requirebinding)
- [`buildWorker(): the precache is N files, X MB, past the Y MB cap`](#buildworker-the-precache-is-n-files-x-mb-past-the-y-mb-cap)
- [`startWorker(): no precache list. …`](#startworker-no-precache-list-)
- [`TypeError: startWorker(): contract is required: …`](#typeerror-startworker-contract-is-required-)
- [`error: Could not resolve: "workbox-core". Maybe you need to "bun install"?`](#error-could-not-resolve-workbox-core-maybe-you-need-to-bun-install)
- [`buildWorker() runs on Bun: it is running on Node`](#buildworker-runs-on-bun-it-is-running-on-node)
- [`buildWorker(): app/service-worker.ts does not exist.`](#buildworker-appservice-workerts-does-not-exist)
- [`buildWorker(): expected one React Router browser manifest`](#buildworker-expected-one-react-router-browser-manifest)
- [`buildWorker(): build/client/offline.html does not exist`](#buildworker-buildclientofflinehtml-does-not-exist)
- [`buildWorker(): … is outside ….`](#buildworker--is-outside-)
- [`buildWorker(): Bun.build failed:`](#buildworker-bunbuild-failed)
- [`Cross-site request refused`](#cross-site-request-refused)
- [`Expected a JSON body`](#expected-a-json-body)
- [`Malformed JSON body`](#malformed-json-body)
- [`The form sent an input the API would refuse`](#the-form-sent-an-input-the-api-would-refuse)
- [`alxia-react-router: the error catalogue (…) was not read`](#alxia-react-router-the-error-catalogue--was-not-read)
- [`alxia-react-router: the error catalogue was not checked, keeping what is held`](#alxia-react-router-the-error-catalogue-was-not-checked-keeping-what-is-held)
- [`alxia-react-router: the error catalogue was not warmed`](#alxia-react-router-the-error-catalogue-was-not-warmed)
- [`alxia-react-router: ttlMs threw, using retryMs`](#alxia-react-router-ttlms-threw-using-retryms)
- [`alxia-react-router: ttlMs is not a duration, using retryMs`](#alxia-react-router-ttlms-is-not-a-duration-using-retryms)
- [`TypeError: createErrorCatalogue(): needs at least one language.`](#typeerror-createerrorcatalogue-needs-at-least-one-language)
- [`<api>: <operation> (request <id>) answered <status> <code>`](#api-operation-request-id-answered-status-code)
- [`<api>: <operation> (request <id>) answered <status> without GraphQL`](#api-operation-request-id-answered-status-without-graphql)
- [`<api>: <operation> (request <id>) unreachable`, `timeout` or `invalid-response`](#api-operation-request-id-unreachable-timeout-or-invalid-response)
- [`<api>: <operation> (request <id>) aborted`](#api-operation-request-id-aborted)
- [`TypeError: sessionCookies(): the … name "…" is not a cookie name (an RFC 6265 token: …). Pass a name such as "my-app_session".`](#typeerror-sessioncookies-the--name--is-not-a-cookie-name-an-rfc-6265-token--pass-a-name-such-as-my-app_session)
- [`TypeError: sessionCookies(): the … name "…" already carries a prefix. Pass the base name: the package adds __Host- (session) or __Secure- (challenge) when secure is true.`](#typeerror-sessioncookies-the--name--already-carries-a-prefix-pass-the-base-name-the-package-adds-__host--session-or-__secure--challenge-when-secure-is-true)
- [`TypeError: sessionCookies(): challengeHostPrefix needs challengePath: "/" ...`](#typeerror-sessioncookies-challengehostprefix-needs-challengepath--a-__host--cookie-must-have-path-got-)
- [`TypeError: sessionCookies(): challengeSeconds must be a positive integer; got ….`](#typeerror-sessioncookies-challengeseconds-must-be-a-positive-integer-got-)
- [`TypeError: sessionCookies(): challengePath must start with "/" and hold no ";" or control character; got ….`](#typeerror-sessioncookies-challengepath-must-start-with--and-hold-no--or-control-character-got-)
- [`TypeError: sessionCookies(): sameSite must be "lax", "strict" or "none"; got ….`](#typeerror-sessioncookies-samesite-must-be-lax-strict-or-none-got-)
- [`TypeError: sessionCookies(): sameSite "none" needs secure: true, since a browser drops a SameSite=None cookie without Secure.`](#typeerror-sessioncookies-samesite-none-needs-secure-true-since-a-browser-drops-a-samesitenone-cookie-without-secure)
- [`TypeError: signedSession(): secret must be a string of at least 32 characters.`](#typeerror-signedsession-secret-must-be-a-string-of-at-least-32-characters)
- [`TypeError: signedSession(): the name "…" must be an RFC 6265 token without a __Host- or __Secure- prefix; …` or `maxAge must be a positive integer of seconds; got ….`](#typeerror-signedsession-the-name--must-be-an-rfc-6265-token-without-a-__host--or-__secure--prefix--or-maxage-must-be-a-positive-integer-of-seconds-got-)
- [`TypeError: createSignInThrottle(): globalMode must be 'refuse' or 'delay'; got ….`](#typeerror-createsigninthrottle-globalmode-must-be-refuse-or-delay-got-)
- [`TypeError: createSignInThrottle(): … must be a positive integer; got ….` or `… must be a positive integer or 0; got ….`](#typeerror-createsigninthrottle--must-be-a-positive-integer-got--or--must-be-a-positive-integer-or-0-got-)
- [`TypeError: signInFlow(): paths.… must be a path of this site with no query or fragment, starting with a single "/"; got ….`](#typeerror-signinflow-paths-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got-)
- [`TypeError: signInPath(): options.path must be a path of this site with no query or fragment, starting with a single "/"; got ….`](#typeerror-signinpath-optionspath-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got-)
- [`TypeError: signInFlow(): json must come from jsonActions(), which carries the site check every step runs; this object has none (a hand-made double?). Pass the app's jsonActions({ origin }) instance, or a spread copy of it.`](#typeerror-signinflow-json-must-come-from-jsonactions-which-carries-the-site-check-every-step-runs-this-object-has-none-a-hand-made-double-pass-the-apps-jsonactions-origin--instance-or-a-spread-copy-of-it)
- [`TypeError: signInFlow(): the code "…" is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.`](#typeerror-signinflow-the-code--is-both-the-wrong-code-code-codesinvalidcode-and-in-codeschallengeover-a-wrong-code-that-leaves-tries-cannot-end-the-challenge)
- [`TypeError: serializeCookie(): the name "…" is not a cookie name (an RFC 6265 token).`](#typeerror-serializecookie-the-name--is-not-a-cookie-name-an-rfc-6265-token)
- [`TypeError: serializeCookie(): the path "…" is not a cookie path: it must start with "/" and hold no ";" or control character.`](#typeerror-serializecookie-the-path--is-not-a-cookie-path-it-must-start-with--and-hold-no--or-control-character)
- [`TypeError: statePath(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`](#typeerror-statepath-a-token-pages-path-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got-)
- [`TypeError: linkArgs(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`](#typeerror-linkargs-a-token-pages-path-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got-)
- [`TypeError: spendToken(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`](#typeerror-spendtoken-a-token-pages-path-must-be-a-path-of-this-site-with-no-query-or-fragment-starting-with-a-single--got-)
- [`TypeError: authLinks(): resetDone must be a path of this site, starting with a single "/"; got ….`](#typeerror-authlinks-resetdone-must-be-a-path-of-this-site-starting-with-a-single--got-)
- [`Type '…' is not assignable to type 'undefined'` passing a context to a step](#type--is-not-assignable-to-type-undefined-passing-a-context-to-a-step)
- [`503 unavailable` from the `health` probe](#503-unavailable-from-the-health-probe)
- [`GET /health is declared twice: keep one; …`](#get-health-is-declared-twice-keep-one-)

**Types**

- [`Property 'alxia' does not exist on type 'Readonly<RouterContextProvider>'`](#property-alxia-does-not-exist-on-type-readonlyroutercontextprovider)
- [`Property '…' does not exist on type 'BaseContext & …'`](#property--does-not-exist-on-type-basecontext--)
- [`Type '…' does not satisfy the constraint 'AnyAlxia | ReactRouterServer<AnyAlxia>'`](#type--does-not-satisfy-the-constraint-anyalxia--reactrouterserveranyalxia)
- [`Type '(app: …) => void' is not assignable to type '(app: …) => AnyAlxia'`](#type-app---void-is-not-assignable-to-type-app---anyalxia)
- [`Property '…' does not exist on type 'BaseContext & { readonly 'Register.server must be typeof server, the default export of createServer()': never; }'`](#property--does-not-exist-on-type-basecontext---readonly-registerserver-must-be-typeof-server-the-default-export-of-createserver-never-)
- [`Subsequent property declarations must have the same type. Property 'server' must be of type …`](#subsequent-property-declarations-must-have-the-same-type-property-server-must-be-of-type-)
- [`Type '{ …; nonce: string | undefined; }' is not assignable to type 'ServerRouterProps' with 'exactOptionalPropertyTypes: true'`](#type---nonce-string--undefined--is-not-assignable-to-type-serverrouterprops-with-exactoptionalpropertytypes-true)

**Traps**

- [`bun build/server/index.js` exits at once, printing nothing](#bun-buildserverindexjs-exits-at-once-printing-nothing)
- [A script of the page has no nonce](#a-script-of-the-page-has-no-nonce)
- [A loader reads `null` from the app's own key](#a-loader-reads-null-from-the-apps-own-key)
- [A page answers alxia's JSON 404 or 405 instead of rendering](#a-page-answers-alxias-json-404-or-405-instead-of-rendering)
- [A streamed page arrives in one piece](#a-streamed-page-arrives-in-one-piece)
- [The logger times a streamed page at a few milliseconds](#the-logger-times-a-streamed-page-at-a-few-milliseconds)
- [A page, or a missing path, answers 401 behind a guard](#a-page-or-a-missing-path-answers-401-behind-a-guard)
- [The logger, CORS or secure headers miss the client's files](#the-logger-cors-or-secure-headers-miss-the-clients-files)
- [A `page()` is not served under `react-router dev`](#a-page-is-not-served-under-react-router-dev)
- [A `publish` under `react-router dev` misses the sockets opened before an edit](#a-publish-under-react-router-dev-misses-the-sockets-opened-before-an-edit)
- [The build has a package's Node variant, not its `bun` one](#the-build-has-a-packages-node-variant-not-its-bun-one)
- [`request.url` in a loader is `http://` and the internal host behind a proxy](#requesturl-in-a-loader-is-http-and-the-internal-host-behind-a-proxy)
- [An unhashed file under `public/assets/` is cached for a year](#an-unhashed-file-under-publicassets-is-cached-for-a-year)
- [A cache the contract did not make is swept](#a-cache-the-contract-did-not-make-is-swept)
- [The update notice never shows](#the-update-notice-never-shows)
- [The worker registers under `react-router dev`](#the-worker-registers-under-react-router-dev)
- [The service worker is not built](#the-service-worker-is-not-built)
- [Offline, a client navigation to a route never visited shows the offline page](#offline-a-client-navigation-to-a-route-never-visited-shows-the-offline-page)
- [An update waits an hour](#an-update-waits-an-hour)
- [The worker cannot fetch another origin](#the-worker-cannot-fetch-another-origin)
- [The manifest is in the wrong language](#the-manifest-is-in-the-wrong-language)
- [A form's own check shows the code (`todos.errors.…`) instead of words](#a-forms-own-check-shows-the-code-todoserrors-instead-of-words)
- [A message shows its `{braces}`](#a-message-shows-its-braces)
- [A refusal shows the API's raw message](#a-refusal-shows-the-apis-raw-message)
- [`apiRefusal` returns undefined](#apirefusal-returns-undefined)
- [The error page shows no request id](#the-error-page-shows-no-request-id)
- [An action shows the error page](#an-action-shows-the-error-page)
- [Behind a TLS proxy every action answers 403](#behind-a-tls-proxy-every-action-answers-403)
- [Right after start, refusals read in the API's words](#right-after-start-refusals-read-in-the-apis-words)
- [`next` is always `/`](#next-is-always-)
- [Sign-in loops on `http://localhost` in Safari](#sign-in-loops-on-httplocalhost-in-safari)
- [A `__Host-` cookie is dropped](#a-__host--cookie-is-dropped)
- [A token page's token shows in a Referer or a search result](#a-token-pages-token-shows-in-a-referer-or-a-search-result)
- [`Blocked request. This host ("…") is not allowed.`](#blocked-request-this-host--is-not-allowed)

## `A prefetch never refreshes the session: the request that follows does.` (`/oidc`)

A server log, on a `.data` request with `Sec-Purpose: prefetch` (or the legacy
`Purpose: prefetch` of an older browser): the pointer rested on a link after the
access token ended. Nothing is lost: the cookie is kept, the prefetch fails and
the click refreshes and loads. A rotated refresh token sent to a prefetch the
browser drops would end the session, so none is asked for. `handleError` of
`entry.server.tsx` may leave these out with `isPrefetch(request)`.
[More](guide/link.md#prefetch-on-intent)

## Thrown or printed

### `A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.`

**When:** under `react-router dev` only, on a page that renders
`ClavixNoticeAlert` or `ManagedIdentityCard` from
`@softistx/alxia-react-router/clavix/react`. The server markup has
`@softistx/material`'s defaults where the client has what the app's providers
set: an icon's `href="/assets/icons/sprites/…"` against the `base` of your
`IconSpritesProvider`, say. The production build is not affected.

**Why:** the app inlines `@softistx/material` in the `ssr` environment
(`ssr.noExternal`), and the subpath stayed external, so it imported a second
copy of material whose contexts no provider filled. Versions before this fix
inline `/entry` and `/document` alone.

**Fix:** update `@softistx/alxia-react-router`: `alxia()` inlines
`/clavix/react` in dev too. An `ssr.noExternal` entry for
`@softistx/alxia-react-router`, added to work around it, can be removed.


### `503 unavailable` from the `health` probe

`createServer({ health: { check } })` answers `503` `unavailable` when
`check` returned `false`, threw, rejected, or did not settle within
`timeout` (1 000 ms by default). The error is not logged: call the check
yourself to see it. A `check` that returns nothing counts as healthy.

Two traps:

- A `/health` declared in `configure` or `beforeAll`, or core's `health()`
  mounted there with its default path, is not shadowed: the app throws at
  startup, see the next entry.
- A check that never settles holds the probe until `timeout`, then answers
  503. Lower `timeout` if the platform's probe gives up sooner.

```ts
createServer({ health: { check: () => db.ping(), timeout: 500 } });
```

### `GET /health is declared twice: keep one; …`

**When:** `createServer({ health })` and another route or plugin declare the
same path: a `/health` route in `configure` or `beforeAll`, or `health()`
mounted with its default `path`. The server throws when it is created.

**Why:** the probe is declared first, and a method and path may be declared
once.

**Fix:** keep one. Drop the hand-written route, or give the other one
another path:

```ts
createServer({
	health: '/health',
	beforeAll: (app) => app.plugin(health({ path: '/live' })),
});
```

See also core's [declared
twice](https://github.com/softistx/alxia/blob/develop/packages/core/docs/troubleshooting.md#get--is-declared-twice).

### `Not a step-up intent` (a 400 from `stepUp.route`)

**When:** a page posts to the route that serves `stepUpSteps().route` with an
`intent` other than `request-step-up` or `confirm-step-up`, or a
`confirm-step-up` whose `challenge` or `code` is not a string.

**Why:** `route()` answers only those two intents and runs nothing else.

**Fix:** post the intents with the fields `useStepUp` gives your `confirm.post`
(`challenge`, `code`, `via`), as JSON:

```ts
confirm.submit(
	{ intent: 'confirm-step-up', challenge, code, via },
	{ method: 'post', action: '/step-up', encType: 'application/json' },
);
```

### `alxia-react-router: … is running on Node, and alxia's server runs on Bun. …`

**When:** `bun run dev`, `vite preview`, or a `react-router build` that
prerenders or builds a service worker (`app/service-worker.ts`), on a machine
where a node is installed. The full message under `react-router dev`:

```
alxia-react-router: react-router dev is running on Node, and alxia's server runs on Bun. Add a bunfig.toml beside package.json with "[run]" and "bun = true", so bun run starts it on Bun, or run it as bun --bun react-router dev.
```

**Why:** the `react-router` and `vite` CLIs start with
`#!/usr/bin/env node`. `bun run` honours that line when a node is on the
`PATH`, so the dev server, and alxia's server inside it, run on Node,
where `Bun` does not exist.

**Fix:** a `bunfig.toml` beside `package.json`, so `bun run` starts every
script on Bun:

```toml
[run]
bun = true
```

Or run the one command on Bun: `bun --bun react-router dev`. Under
`vite preview` or a prerendering build, the message begins
`alxia-react-router: vite preview, or a react-router build that prerenders, is running on Node`
and names `bun --bun vite preview` and `bun --bun react-router build`. A
build that has a service worker reads
`alxia-react-router: react-router build with a service worker is running on Node, and the worker is bundled by Bun.build`
and names the same `bun --bun react-router build`.

### `alxia-react-router: react-router build with a service worker is running on Node, and the worker is bundled by Bun.build`

The same cause as
[the entry above](#alxia-react-router--is-running-on-node-and-alxias-server-runs-on-bun-):
the build runs on Node, and the worker is bundled with `Bun.build`. Run it as
`bun --bun react-router build`, or add a `bunfig.toml` beside `package.json`
with `[run]` and `bun = true`.

### `ReferenceError: Bun is not defined`

**When:** the first request to a page, with a stack through the app's
own code or alxia's, from a server running on Node that the plugin did
not start, so it could not refuse it: `node build/server/index.js`, or a
`start` script that runs one.

**Fix:** run the server on Bun: `bun build/server/index.js`. Under
`react-router dev` or `vite preview`, the plugin refuses Node at startup
with [the entry above](#alxia-react-router--is-running-on-node-and-alxias-server-runs-on-bun-).

### `alxiaOf(): this request has no alxia context. …`

```text
Error: alxiaOf(): this request has no alxia context. Serve the React Router app through alxia: add alxia() from @softistx/alxia-react-router/vite to vite.config.ts's plugins, or, with a server of your own, serve the build through reactRouter() from @softistx/alxia-react-router.
```

**When:** a loader calls `alxiaOf`, or reads `context.alxia`, and
`alxiaContext` was not set. `context.alxia` throws the same error: it reads
that key. With two copies of `@softistx/alxia-react-router` in one process (the
third case below), the getter is the copy loaded last, which reads its own
key: one copy is the fix for both.

**Why:** one of three:

- the request did not go through alxia: `vite.config.ts` has no `alxia()`,
  the build runs under `react-router-serve`, or a unit test calls the
  loader with a bare `RouterContextProvider`;
- a server of your own, without the plugin, serves the build without
  `reactRouter()`;
- a server of your own, without the plugin, in a monorepo: the server
  build holds **its own copy** of `@softistx/alxia-react-router`. Vite leaves a
  package external only when it resolves under `node_modules` to a `.js`
  file. A package linked from a workspace (`workspace:^`, `bun link`)
  resolves to its folder, outside `node_modules`, and Vite bundles it into
  `build/server/index.js` with a second `alxiaContext` the server never
  sets.

**Fix:** add `alxia()` to `vite.config.ts`, as in the
[setup](guide/getting-started.md). With a server of your own in a monorepo, tell
Vite to leave the package external:

```ts
// vite.config.ts
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	ssr: { external: ['@softistx/alxia-react-router'] },
	plugins: [reactRouter()],
});
```

`grep '@softistx/alxia-react-router' build/server/index.js` should show an
`import … from "@softistx/alxia-react-router"` line, not the package's code. In a
unit test, set the key yourself:

```ts
import { alxiaContext } from '@softistx/alxia-react-router';
import { RouterContextProvider } from 'react-router';

const context = new RouterContextProvider();
context.set(alxiaContext, { user: { name: 'Ada' } });
await loader({ context, request: new Request('http://localhost/'), params: {} } as never);
```

### `TypeError: undefined is not an object (evaluating 'context.alxia.user')`

**When:** a unit test calls a loader that reads `context.alxia` with a
`new RouterContextProvider()`, and nothing in the test imports
`@softistx/alxia-react-router`; destructured, `const { user } = context.alxia` fails
with `TypeError: Cannot destructure property 'user' from null or undefined
value`. A `clientLoader` or a `clientAction` reading it fails the same way
in the browser.

**Why:** `context.alxia` is a getter `@softistx/alxia-react-router` defines on React
Router's provider when it is first imported. The loader's module need not
import it, and the browser never loads it: the alxia context is the
server's.

**Fix:** in the test, set the key the getter reads, imported from
`@softistx/alxia-react-router`, which installs the getter:

```ts
import { alxiaContext } from '@softistx/alxia-react-router';
import { RouterContextProvider } from 'react-router';

const context = new RouterContextProvider();
context.set(alxiaContext, { user: { name: 'Ada' }, server: undefined });
await loader({ context, request: new Request('http://localhost/'), params: {} } as never);
```

On the client, read the data the server's loader returned instead.

### `Error: No value found for context`

**When:** a loader, action or middleware calls `context.get(key)` with a
key made by `createContext()` with no default value, in a file under
`app/`, and a server of your own, without the plugin, set it in
`getLoadContext`.

**Why:** `react-router build` bundles `app/context.ts` into
`build/server/index.js`. A server outside the build, which imports
`app/context.ts` itself, holds another `createContext()` object. React
Router matches keys by identity, so that server's
`context.set(userContext, user)` sets a key the loaders never read.

```ts
// server.ts, without the plugin: the trap
import { userContext } from './app/context'; // not the build's copy
reactRouter(app, { build, getLoadContext: ({ user }, context) => context.set(userContext, user) });
```

**Fix:** serve the app with the plugin, `alxia()` in `vite.config.ts`: the
server is then built with the routes, and `app/context.ts` is one module
for both, in dev and in the build. See
[the app's own context keys](guide/typing-the-loaders.md#the-apps-own-context-keys).

Without the plugin, read alxia's context with `alxiaOf`: its key,
`alxiaContext`, lives in this package under `node_modules`, which Vite
leaves external, so the build and the server load one module. A key
exported by a package installed under `node_modules` (`@acme/session`)
works for the same reason.

### `alxia-react-router: … must export createServer() from @softistx/alxia-react-router as its default export: …`

```text
TypeError: alxia-react-router: app/server.ts must export createServer() from @softistx/alxia-react-router as its default export: export default createServer({ … }).
```

Under `react-router dev`, Vite's error page shows it, and the request is a
500. In a build, `bun build/server/index.js` throws it at startup.

**When:** the server file has no default export, or its default is not
what `createServer()` returns: an alxia app, a named `export const server`,
or the options object itself.

**Why:** the plugin makes the app with the default export's `create`, and
listens with its `start`.

**Fix:** export the server as the default:

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';

const server = createServer({ configure: (app) => app });
export default server;
```

An alxia app of your own, with `reactRouter()` on it, is served without the
plugin: see [a server of your own](guide/customising-the-server.md#a-server-of-your-own-without-the-plugin).

### `alxia-react-router: the entry … does not exist. …`

```text
Error: alxia-react-router: the entry server/main.ts does not exist. Create it, or leave entry out to use app/server.ts, or the default server without it.
```

**When:** `alxia({ entry })` names a file that is not there, relative to
Vite's root. Under `react-router dev` each request is a 500 saying so;
`react-router build` fails.

**Why:** a missing `app/server.ts` falls back to the default server, but an
`entry` you named is taken as meant.

**Fix:** correct the path, or leave `entry` out.

### `alxia-react-router: the worker … does not exist. …`

```text
Error: alxia-react-router: the worker app/pwa/worker.ts does not exist. Create it, or leave worker out to build app/service-worker.ts when it exists.
```

**When:** `alxia({ worker })` names a file that is not there, relative to
Vite's root, and `react-router build` fails.

**Why:** a missing `app/service-worker.ts` just means no worker, but a
`worker` you named is taken as meant.

**Fix:** correct the path, or leave `worker` out.

### `alxia-react-router: React Router's Vite plugin is not in this config. …`

```text
Error: alxia-react-router: React Router's Vite plugin is not in this config. Add reactRouter() from @react-router/dev/vite beside alxia() in vite.config.ts.
```

**When:** Vite starts, for `react-router dev`, `react-router build` or
`vite`, with `alxia()` and no `reactRouter()`.

**Why:** the plugin reads React Router's config (the app directory, the
build directory, the server build's file name) from React Router's own
plugin.

**Fix:** list both, in any order:

```ts
// vite.config.ts
import { alxia } from '@softistx/alxia-react-router/vite';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [reactRouter(), alxia()] });
```

### `alxia-react-router: serverBundles splits React Router's server build in several, and alxia serves one. …`

```text
Error: alxia-react-router: serverBundles splits React Router's server build in several, and alxia serves one. Remove serverBundles from react-router.config.ts.
```

**When:** `react-router.config.ts` sets `serverBundles`.

**Why:** the plugin builds one server, `build/server/index.js`, with React
Router's build inside it. Server bundles make several, each its own
`index.js`.

**Fix:** remove `serverBundles`. One alxia server serves every route.

### `alxia-react-router: Vite's ssr environment does not run modules in this process, so the server cannot be loaded.`

**When:** under `react-router dev`, Vite's `ssr` environment is not a
runnable one: another plugin replaced it with an environment that runs
elsewhere, such as a worker runtime.

**Why:** the plugin loads the server with the `ssr` environment's module
runner, in Vite's own process, where Bun runs the app. The check reads the
environment's `runner` itself, so an app whose Vite is another copy than
the one this package was tested with passes it.

**Fix:** drop the plugin that replaces the `ssr` environment. alxia runs
under Bun, not in a worker runtime.

### `alxia-react-router: a WebSocket upgrade failed: …`

Printed by Vite's logger, followed by the error's stack.

**When:** under `react-router dev`, a client opens a WebSocket to the app,
and loading the server throws: `app/server.ts`, or a module it imports,
throws when it runs or does not compile, or the plugin itself fails (the
prefix is then followed by its own message, such as `Vite's ssr
environment does not run modules in this process`). Under `vite preview`,
the built server failed to load: the prefix is followed by
[`… does not exist. Run react-router build before vite preview.`](#alxia-react-router-buildserverindexjs-does-not-exist-run-react-router-build-before-vite-preview)
or [`… is not alxia's server: …`](#alxia-react-router-buildserverindexjs-is-not-alxias-server-its-default-export-has-no-fetch-),
whose fixes apply. The client's handshake gets a `500`, and no socket.

**Why:** the plugin loads the server, through Vite's SSR runner, on each
upgrade as on each request, so that an edit is used from the next
connection. An HTTP request with the same error goes to Vite's error
page; an upgrade has no page to show, so the error is printed.

**Fix:** fix the error the stack names. The next connection loads the
server again, with no restart.

### `The React Router Vite plugin requires the use of a Vite config file`

React Router's Vite plugin throws it.

**When:** a script or a test starts Vite with `createServer({
configFile: false, plugins: [alxia(), reactRouter()] })`.

**Why:** React Router's plugin reads its options from a config file, and
refuses inline ones.

**Fix:** write the config to a file, and point `configFile` at it:

```ts
import { createServer } from 'vite';

const server = await createServer({
	root,
	configFile: `${root}/vite.config.ts`,
	server: { port: 0 },
});
await server.listen();
```

### `No route matches URL "/assets/…"`

React Router's 404 page answers every file under `/assets`.

**When:** in a build, the server runs in `development`: `createServer({
mode: 'development' })`, or a server of your own with `reactRouter(app, {
mode: 'development' })`.

**Why:** in `development` the client's files are left to Vite's dev
server, so nothing serves `build/client`, and the catch-all gets the
assets. Under the plugin the mode follows the command, `production` in a
build, whatever `NODE_ENV` says; only an explicit `mode` changes it.

**Fix:** leave `mode` out, or set it from where the server runs:

```ts
// server.ts, without the plugin
reactRouter(app, { build, client: 'build/client', mode: 'production' });
```

### A link form shows "Something went wrong. Try again.", or a success after a refused token

**When:** a page posts to a mail-link route with `fetch` and the form shows
"Something went wrong. Try again." (or the app's own `unreachable` option
text of `postLinkRequest` / `postLinkArgs`), or shows success after a
refused token.

**Why:** `linkArgs` and the link helpers answer with a 302, and `fetch`
follows it and reads the next page. Or the route has a component: React
Router then answers a `fetch` POST with the page's HTML, not the action's JSON.

**Fix:** make the route a resource route (an `action` and no default
export), wrap the action in `handingOver`, and post with `postLinkArgs` or
`postLinkRequest`, which send the `X-Alxia-Link: json` header it looks for.
Give it a path of its own (`/reset/submit` beside the `/reset` page, since
two routes cannot serve one path), and a `loader` that redirects to the
page for the GET a native post is sent back to. See
[the guide](guide/session.md#a-page-that-posts-with-fetch).

### ``You made a POST request to "/" but did not provide an `action` for route "root", so there is no way to handle the request.``

React Router prints it, and answers `405`.

**When:** a `POST /` to an app whose index route has the action.

**Why:** a `POST /` is the root route's. The index route's action is
`POST /?index`; React Router's own `<Form>` adds `?index` when it posts
from an index route. This is React Router's behaviour, not alxia's.

**Fix:** post to `/?index`, as `<Form method="post">` does, or in a test:

```ts
await app.request('/?index', { method: 'POST', body: new URLSearchParams({ step: '2' }) });
```

The single-fetch form is `POST /_.data?index`.

### `RangeError: connectionPage(): wanted must be an integer of at least 1; got …`

`connectionPage` (`/lists`) was given a `wanted` page, a `pageSize` or a
`maxFirst` (the message names which) that is not a whole number of at least 1.
It is most often an unchecked `?page=`: `Number('abc')` is `NaN`, and `?page=0`
or `?page=-2` reach the loader as they are. Check the parameter first:

```ts
const asked = Number(new URL(request.url).searchParams.get('page') ?? 1);
const wanted = Number.isInteger(asked) && asked >= 1 ? asked : 1;
const result = await connectionPage(wanted, 20, fetchPage);
```

### `TypeError: socialRoutes(): paths.base must be a path of this site with no query or fragment, starting with a single "/"; got …`

`paths.base`, `paths.signIn` or `paths.secondFactor` (the message names which)
is not a path of this site: it has no leading `/`, starts with `//`, or holds a
`?` or `#`.

```ts
socialRoutes({ /* … */ paths: { base: '/auth', signIn: '/sign-in' } });
```

### `TypeError: socialRoutes(): flowCookie.name "…" must be an RFC 6265 cookie name with no __Secure- or __Host- prefix …`

`flowCookie.name` holds a character a cookie name cannot (a space, `;`, `=`), or
already carries `__Secure-` or `__Host-`. Give the base name: the package adds
`__Secure-` when `secure` is true.

```ts
socialRoutes({ flowCookie: { secure: true, name: 'my_social_flow' } /* … */ });
```

### `TypeError: socialRoutes(): flowCookie.seconds must be a finite number above 0; got …`

`flowCookie.seconds` is `0`, negative, `NaN` or `Infinity`. It is the time the
sign-in may take at the provider; the default is 600.

```ts
socialRoutes({ flowCookie: { secure: true, seconds: 600 } /* … */ });
```

### `404 Not Found` from `/auth/:provider`, its link or its callback

The `:provider` of the URL is not in `providers`, or `link` was mounted
without a `linkStart`. `start`, `link` and `callback` throw the 404 before reading the cookie or calling the API.

```ts
socialRoutes({ providers: ['google', 'github'] /* … */ });
```

### A provider link lands back with `?error=social_cross_site`

**When:** the link URL (`/auth/:provider/link`) is opened by a request whose `Sec-Fetch-Site` is any value but `same-origin` and `none` (`cross-site`, `same-site`…): a link or redirect on another site, or on a sibling subdomain.

**Why:** the session cookie is `SameSite=Lax`, so such a navigation carries it, and a page must not start a link for a visitor. `link` refuses it before `linkStart` runs and sets no cookie. A request with `same-origin` or `none` (a typed URL, a bookmark) goes on. With no header (Safari before 16.4, old browsers) the guard cannot tell, so the link goes on and only the `SameSite=Lax` cookie protects it: a missing header never raises this error.

**Fix:** start the link from your own page, with a `<Link>` or a `<Form method="get">` that navigates inside the app (`same-origin`). To show another message, read the code from `errorParam` on the link landing (`?error=social_cross_site`, see [Linking a provider](guide/session.md#linking-a-provider)); `crossSiteCode` renames it.

```ts
socialRoutes({ /* … */ crossSiteCode: 'link_refused' });
```

### A provider link lands back with `?error=invalid_session`

**When:** `complete` answers `session` or `secondFactor` for a link flow.

**Why:** the callback knows the flow is a link (`kind: 'link'`) and only a `linked` or `error` outcome fits it.

**Fix:** branch on `kind` in `complete` and answer `{ kind: 'linked' }` for a link.

```ts no-check
complete: (input, { kind }) => kind === 'link' ? api.link(input) : api.signIn(input),
```

### `TypeError: reactRouter(): client is …, which is not a directory. …`

```text
TypeError: reactRouter(): client is build/clinet, which is not a directory. Pass the client build, build/client by default.
```

**When:** at startup, `client` — `createServer`'s, `create`'s or
`reactRouter`'s — names a path that is missing or a file.

**Why:** the folder is read when the app is made, to declare a route per
top-level entry. A relative path is resolved against the process's
working directory, not the server file. Under the plugin, with no
`client` option, the folder is `build/client` resolved against the built
file, and is found wherever the process starts.

**Fix:** build first, leave `client` to the plugin, or pass the folder
relative to the file that names it:

```ts
reactRouter(app, { build, client: new URL('./build/client', import.meta.url) });
```

### `TypeError: reactRouter(): … cannot be served at a path of its own name; rename it. …`

**When:** at startup, a top-level file or folder of the client build — a
copy of `public/` — has a name no route can carry: `a:b.txt` (a `:` starts
a parameter), `*x` (a `*` is a wildcard). The message ends with the core's
refusal, which says which.

A name a URL only encodes is fine: `my file.pdf` is served at
`/my%20file.pdf`, `café.png` at `/caf%C3%A9.png`, as a browser asks for
them.

**Fix:** rename the file in `public/`, or move it into a folder: a file
inside a folder is served by that folder's `static` route, whatever its
name.

### A "load more" lands on the route's `ErrorBoundary`

**When:** the loader throws (or throws a `Response`) for a request that has the cursor, and the page used `usePagedRows`: the whole route is replaced by its `ErrorBoundary` instead of showing the rows with a retry button.

**Why:** React Router sends the error of a fetcher's load to the route's boundary. `usePagedRows` only sees what the fetcher answers, so its `error` is `true` for an answer that is not a page, not for a throw.

**Fix:** wrap the read in `orFailed(after, run)` from `@softistx/alxia-react-router/lists`, which answers `{ failed: true }` for a request that has the cursor and rethrows otherwise (and rethrows a redirect):

```ts
export function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	return orFailed(url.searchParams.get('after'), () => listUsers(url.searchParams));
}
```

By hand, that is:

```ts
export async function loader({ request }: Route.LoaderArgs) {
	const url = new URL(request.url);
	try {
		return await listUsers(url.searchParams);
	} catch (error) {
		if (url.searchParams.has('after')) return { message: 'unavailable' };
		throw error;
	}
}
```

The rows stay, `error` is `true`, and `loadMore` retries.

### `useFetcherPromise: a newer call replaced this one before the fetcher answered` (or `… the component unmounted before the fetcher answered`)

**When:** the Promise `run(submit)` returned rejects with a `FetcherPromiseAborted` instead of the action's answer.

**Why:** `'superseded'`: `run` was called again while the first call was still waiting (a double click), so only the newer call gets the answer. `'unmounted'`: the component left before the fetcher answered. When it left because the reload removed it (a row deleting itself), pass `settleOn: 'answer'`, so the Promise settles on the action's answer before the loaders revalidate (see the [fetcher guide](guide/fetcher.md#a-caller-the-reload-removes-settleon)).

**Fix:** disable the control while the Promise is pending, and tell the two cases from a refusal by the class:

```ts
import { FetcherPromiseAborted } from '@softistx/alxia-react-router/fetcher';

try {
	await run(() => post({ intent: 'delete', id }));
} catch (error) {
	if (error instanceof FetcherPromiseAborted) return;
	setError((error as Error).message); // the refusal's message
}
```

### `useFetcherPromise: the submission ended without a new answer`

**When:** the Promise `run(submit)` returned rejects with a `FetcherPromiseNoAnswer` (in earlier versions it stayed pending forever).

**Why:** the fetcher went busy and idle again, but the action answered `null`, `undefined` or the very data the fetcher already held, so there is no new answer to settle the call.

**Fix:** have the action answer a fresh object (`{ ok: true }`), or handle the class when "nothing to say" is a normal outcome:

```ts
import { FetcherPromiseNoAnswer } from '@softistx/alxia-react-router/fetcher';

try {
	await run(() => post({ intent: 'touch', id }));
} catch (error) {
	if (!(error instanceof FetcherPromiseNoAnswer)) throw error;
}
```

### `useSectionSave`: the section never shows its refusal, or another section's save closes it

**When:** a section posts but its field errors and notice never appear, or saving one section ends the edit of another.

**Why:** the hook only reads an answer whose `intent` equals its own `intent`. An action that answers without the `intent` (a hand-written `{ ok: false }`) is ignored, and two sections given the same `intent` read each other's answers.

**Fix:** answer through `sectionAction(errors, language, intent, run, { fieldOf, isStale })` with the `intent` the client posted, and give each section its own name.

```ts
const { intent, ...input } = (await jsonActions().readJson(request)) as { intent: string };
return sectionAction(apiErrors, 'en', intent, () => save(input), { fieldOf, isStale });
```

### A debounced load lands on the route's `ErrorBoundary`

**When:** the resource route behind `useDebouncedFetcher` throws (or throws a `Response`) and the whole page is replaced by its `ErrorBoundary` instead of showing the previous suggestions with a retry.

**Why:** React Router sends the error of a fetcher's load to the route's boundary. `useDebouncedFetcher` only sees what the fetcher answers, so a failure it can show with `retry` has to be an answer.

**Fix:** answer `{ failed: true }` instead of throwing, for example with `orFailed(q, run)` from `@softistx/alxia-react-router/lists` (any non-empty value as its first argument makes it answer `{ failed: true }` on an error), and pass `keep` so a failure is never shown as the previous answer:

```ts
export function loader({ request }: Route.LoaderArgs) {
	const q = new URL(request.url).searchParams.get('q');
	return orFailed(q, () => suggest(q));
}
// in the component
const { data, retry } = useDebouncedFetcher<typeof loader>(typed, toUrl, {
	keep: (answer) => !('failed' in answer),
});
```

### The client's files are served uncompressed

A response for a script, a stylesheet or an SVG has no `Content-Encoding`,
though the request sent `Accept-Encoding: br, gzip`.

**When:** the server answers from `build/client`, and no `.br` or `.gz`
sits beside the file.

**Why:** the server never compresses on a request: it serves the copies
`react-router build` writes. They are missing when `alxia({ precompress:
false })` is set, when the build did not go through `alxia()` (a
`build/client` copied from a build before the option, or made by another
tool), when the file is under 1 kB or not compressible (an image, say), or
when `createServer({ precompressed: false })` is set. A compressed copy that
is not smaller than the file is not written.

A single-page app (`ssr: false` in `react-router.config.ts`) has no alxia server: the plugin builds the service worker only and writes no copies, so whatever serves `build/client` has to compress it.

**Fix:** build with the plugin, and check the copies exist:

```sh
bun run build && ls build/client/assets | grep -E '\.(br|gz)$'
curl -sI -H 'Accept-Encoding: br' http://localhost:3000/assets/entry.js | grep -i content-encoding
```

### `Refused to execute inline script because it violates the following Content Security Policy directive: "default-src 'none'"`

The browser's console prints it; the page renders on the server, then
never hydrates, and a `<Form>` does not post (`form-action 'none'`).

**When:** `@softistx/alxia-secure-headers` is used with its default policy.

**Why:** the default, `default-src 'none'; base-uri 'none'; form-action
'none'; frame-ancestors 'none'`, suits an API. A page loads its bundles
from `/assets`, runs React Router's inline scripts, and posts forms.

**Fix:** use `pageHeaders` for the pages, a strict policy with a nonce per
request and no `'unsafe-inline'` in `script-src`, and `secureHeaders` without
a policy in `beforeAll` for the client's files
([the recipe](guide/csp-nonce.md#1-the-headers-in-appserverts)); the entry
passes the nonce on ([guide](guide/csp-nonce.md#a-csp-nonce)):

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';
import { pageHeaders, secureHeaders } from '@softistx/alxia-secure-headers';

export default createServer({
	beforeAll: (app) => app.use(secureHeaders({ contentSecurityPolicy: false })),
	configure: (app) => app.use(pageHeaders({ https: true })),
});
```

If you must write the policy by hand, give `secureHeaders` a
`contentSecurityPolicy` that names `script-src 'self'` and `nonce: true`
(the nonce is added to `script-src`), never `'unsafe-inline'` there.

### `Refused to execute inline script because it violates the following Content Security Policy directive: "script-src 'self' 'nonce-…'"`

**When:** the root renders an `<InlineScript>` (a theme's boot script, say)
and the policy names a nonce.

**Why:** the script rendered with no `nonce` attribute, because
`useNonce()` found no nonce: the server render has no `<DocumentNonce>`
around the router (an entry of your own that does not provide it), so
`InlineScript` renders a bare `<script>`. The browser then refuses it, and
the page flashes the wrong theme.

**Fix:** wrap the router in the nonce `pageHeaders` (or `secureHeaders({ nonce: true })`)
made, in `entry.server.tsx`, or pass one to the script:

```tsx
// app/entry.server.tsx
import { nonceOf } from '@softistx/alxia-react-router';
import { DocumentNonce } from '@softistx/alxia-react-router/document';

return (
	<DocumentNonce nonce={nonceOf(loadContext)}>
		<ServerRouter context={routerContext} url={request.url} />
	</DocumentNonce>
);
```

or, for one script, `<InlineScript code={THEME_BOOT} nonce={nonce} />`.

Check the response: `curl -s -A 'Mozilla/5.0 Chrome/130' http://localhost:5173/ | grep -o '<script[^>]*>'`
should show `nonce="…"` on the boot script too
([guide](guide/document.md#the-nonce-on-the-server)).

### `A tree hydrated but some attributes of the server rendered HTML didn't match the client properties`

**When:** the page hydrates, and the warning names `<html>` with a `class`
or `style` the server did not render.

**Why:** a boot script (a theme's) sets `class` and `style` on `<html>`
before React hydrates, so the DOM no longer equals the server's HTML.

**Fix:** keep `suppressHydrationWarning` on `<html>`. It silences that
element's own attributes only, not its children:

```tsx
// app/root.tsx
<html lang="en" suppressHydrationWarning>
	<head>
		<InlineScript code={THEME_BOOT} />
	</head>
	<body>{children}</body>
</html>
```

A warning on another element is a real mismatch: a `nonce` the browser hid
is read by `useNonce()` from the document, so never pass it from loader
data ([guide](guide/document.md#the-theme-boot-script)).

### `A tree hydrated but some attributes of the server rendered HTML didn't match the client properties` on a `<style>` with a `nonce`

**When:** in development (`react-router dev`) with a CSP nonce, the console
warns that a tree hydrated but some attributes did not match, and the diff
shows `nonce="…"` on the `<style data-react-router-critical-css>` in `<head>`.

**Why:** React Router renders the critical CSS as a `<style nonce>`. The
server writes the nonce from `<ServerRouter nonce>`, the browser hides the
attribute, and `<Links />` has no nonce to render on the client. Unlike
`<Scripts>` and `<ScrollRestoration>`, `<Links>` does not suppress that
warning.

**Fix:** pass it the nonce `useNonce()` reads, on both sides:

```tsx
// app/root.tsx
import { useNonce } from '@softistx/alxia-react-router/document';

export function Layout({ children }: { children: React.ReactNode }) {
	const nonce = useNonce();
	return (
		<html lang="en">
			<head>
				<Links nonce={nonce} />
			</head>
			<body>{children}</body>
		</html>
	);
}
```

`<Scripts>` and `<ScrollRestoration>` need nothing
([guide](guide/document.md#what-react-router-renders)).

### `useNonce()` is undefined on the server

**When:** the page's inline scripts or `<CspNonceMeta />` render with no
`nonce` attribute although `secureHeaders({ nonce: true })` set one, and
`useNonce()` returns `undefined` in the root.

**Why:** the server render has no `<DocumentNonce>` around the router. The
entry of `@softistx/alxia-react-router/entry` adds it; an entry of your own, such
as React Router's revealed one, does not, and `ServerRouter`'s own `nonce`
prop only reaches the scripts React Router writes.

**Fix:** re-export the package's entry, or wrap the router in your own:

```tsx
// app/entry.server.tsx
export {
	handleRequest as default,
	streamTimeout,
} from '@softistx/alxia-react-router/entry';
```

```tsx
// An entry of your own
import { nonceOf } from '@softistx/alxia-react-router';
import { DocumentNonce } from '@softistx/alxia-react-router/document';

<DocumentNonce nonce={nonceOf(loadContext)}>
	<ServerRouter context={routerContext} url={request.url} />
</DocumentNonce>;
```

([guide](guide/document.md#the-entry))

### `TypeError: InlineScript(): the code contains "</script" or "<!--", which ends or confuses the script element; escape it, such as "<\/script" inside a string`

**When:** a page renders an `<InlineScript code={…} />` whose code holds
`</script` (in any case) or `<!--`.

**Why:** the code is written into the page unescaped. A `</script` ends the
element early, so what follows is HTML, not script, and can be markup an
attacker chose; a `<!--` makes the HTML parser treat the following
`<script` as part of the script's text. A nonce does not help: it only says
the script may run. The component refuses the code instead of rendering it.

**Fix:** keep the code a constant of the app and escape the sequence inside
a string. The code that reaches `InlineScript` must contain `<\/`, which the
browser's script reads as `</`, and which is written `"<\\/script"` in a
source string literal:

```tsx
<InlineScript code={'document.title = "<\\/script>"'} />
```

Never build the code from user input; pass such a value through a `data-`
attribute and read it from the script.
([guide](guide/document.md#the-theme-boot-script))

### `TypeError: createPageLanguage(): the fallback … is not one of the languages; got ….`

```text
TypeError: createPageLanguage(): the fallback "de" is not one of the languages; got ["en","fr"].
```

**When:** the module that calls `createPageLanguage` loads.

**Why:** `fallback` is the language of a page whose root data gives none, so
it must be one of `languages`. The usual cause is a fallback in another
spelling (`en-US` for `en`), or a `languages` list built from a different
source than the fallback.

**Fix:** name a language of the list:

```ts
createPageLanguage({ languages: ['en', 'fr'], fallback: 'en' });
```

### `TypeError: signInFlow(): a second factor needs both the challenge cookie (sessionCookies({ challenge })) and attemptsLeft; without one, give neither.`

```text
TypeError: signInFlow(): a second factor needs both the challenge cookie (sessionCookies({ challenge })) and attemptsLeft; without one, give neither.
```

**When:** the module that calls `signInFlow` loads.

**Why:** a second factor is the challenge cookie (`sessionCookies({ challenge })`)
and the `attemptsLeft` wording together. The flow got only one: cookies with
a challenge and no `attemptsLeft`, or an `attemptsLeft` and cookies built
without `challenge`. TypeScript refuses the first when the cookies are typed
`SessionCookies<true>`; a set typed `SessionCookies<boolean>` (a `challenge`
that may be `undefined`) or a call from JavaScript reaches this check.

**Fix:** give both, or neither:

```ts
// with a second factor
const cookies = sessionCookies({ session: 'my-app_session', challenge: 'my-app_challenge', secure });
signInFlow({ cookies, errors, json, revoke, attemptsLeft });

// without one
const plain = sessionCookies({ session: 'my-app_session', secure });
signInFlow({ cookies: plain, errors, json, revoke });
```

### The error page shows in the fallback language

**When:** on an error document, the root's `<html lang>` or text shows the
fallback language although the visitor uses another.

**Why:** a child route's error keeps the root's loader data. React Router
keeps `loaderData` for every loader that succeeded, so
`useRouteLoaderData('root')` still has it in `Layout` and `ErrorBoundary`.
The data is missing in only three cases:

- the URL matches no route, which is a 404 that runs no loader at all, the
  root's included;
- the root's own loader threw;
- a route's middleware threw (an access gate): React Router skips every
  loader and renders the root's error boundary.

With no data, `pageLanguage(undefined)` has no language to read. In the
browser it keeps the last language it saw and the one picked with
`chooseLanguage`, else reads `<html lang>`, which the server rendered.

**Fix, 404:** add a splat route whose loader throws a 404, so the URL
matches and the root loader runs:

```ts
// app/routes.ts: add it last in your route config
import { route } from '@react-router/dev/routes';

route('*', 'routes/not-found.tsx');
```

```ts
// app/routes/not-found.tsx
import { data } from 'react-router';

export const loader = () => {
	throw data(null, { status: 404 });
};
```

**Fix, middleware:** none is needed from the package's entry
(`@softistx/alxia-react-router/entry`, or `createEntry()`): it puts `{ language }`
from alxia's context (`@softistx/alxia-language`) in the root's data for the server
render, and the browser reads `<html lang>`. An entry of your own does the
same by writing `{ language: alxiaOf(loadContext).language }` into
`routerContext.staticHandlerContext.loaderData.root` when it is missing;
`createEntry({ rootData })` gives the root other data.

**Fix, root loader:** keep the root loader to `{ language: alxia.language }`,
with nothing fallible in it. Load fallible data in child routes, or catch it
and return it as a field.

**Fix, client:** none is needed: a failed client navigation keeps the last
language through `pageLanguage`, and a document the server rendered as an
error reads `<html lang>`.

### `Error: You must render this element inside a <HydratedRouter> element`

**When:** under `react-router dev` or after `react-router build`, every page
answers "Unexpected Server Error" with this message, once
`entry.server.tsx` re-exports `@softistx/alxia-react-router/entry`.

**Why:** the server holds two copies of `react-router`: the one that
renders `ServerRouter` in the entry, and the one `<Links>` and `<Scripts>`
in the root read. They share no context. `alxia()` from
`@softistx/alxia-react-router/vite` keeps them to one (it inlines `/entry`,
`/document` and `/clavix/react`, by an alias in dev and in the build, so they
import the app's `react-router`). The message means `@softistx/alxia-react-router` is listed in
`ssr.external` and `alxia()` is not in use.

**Fix:** add `alxia()` to `vite.config.ts` beside `reactRouter()`, or list
`@softistx/alxia-react-router` in `ssr.noExternal` and remove it from
`ssr.external`.

### `alxia-react-router: … already exists, and reveal leaves it as it is. Run alxia-react-router reveal --force to overwrite it.`

```text
alxia-react-router: app/server.ts already exists, and reveal leaves it as it is. Run alxia-react-router reveal --force to overwrite it.
```

**When:** `bunx alxia-react-router reveal` finds a server file where it
would write one: `app/server.ts`, or the file `alxia({ entry })` names. It
exits 1 and writes nothing.

**Why:** that file is the app's server, customised or not; reveal never
replaces it unasked.

**Fix:** keep it, or overwrite it with the default server, its options
commented:

```sh
bunx alxia-react-router reveal --force
```

### `alxia-react-router: no vite.config.ts in …. Run reveal from the app's root, beside vite.config.ts.`

**When:** `bunx alxia-react-router reveal` runs in a folder with no
`vite.config.ts` (nor `.mts`, `.cts`, `.js`, `.mjs` or `.cjs`): a
subfolder of the app, or another project.

**Why:** reveal reads where to write from the app's `vite.config.ts`,
`alxia({ entry })`, and writes relative to it.

**Fix:** `cd` to the folder that holds `vite.config.ts`, and run it there.

### `alxia-react-router: … gives alxia() an entry reveal cannot read. …`

```text
alxia-react-router: vite.config.ts gives alxia() an entry reveal cannot read. Write it as a string literal, alxia({ entry: 'app/server.ts' }), and run reveal again.
```

**When:** `vite.config.ts` passes `alxia()` an `entry` that is not a string
literal: a constant, a template with `${…}`, a call. Reveal exits 1 and
writes nothing.

**Why:** reveal reads the config as text, cheaply, and does not run it.
Guessing `app/server.ts` would write a file the plugin does not load.

**Fix:** write the path as a literal, run reveal, then compute it again if
you need to:

```ts
// vite.config.ts
import { alxia } from '@softistx/alxia-react-router/vite';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [reactRouter(), alxia({ entry: 'server/main.ts' })] });
```

### `alxia-react-router: … computes appDirectory, which reveal cannot read. …`

```text
alxia-react-router: react-router.config.ts computes appDirectory, which reveal cannot read. Write it as a string literal, appDirectory: 'app', and run reveal again.
```

**When:** `react-router.config.ts` sets `appDirectory` to something other
than a string literal, and `vite.config.ts` names no `entry`. Reveal exits
1 and writes nothing.

**Why:** the same as above: reveal does not run the config, and `app/`
might not be the folder the plugin reads.

**Fix:** write `appDirectory` as a literal for the time of the reveal, or
name the file in `vite.config.ts`, `alxia({ entry: 'src/server.ts' })`.

### `alxia-react-router: unknown command ….`

**When:** the bin is given a command other than `reveal`, such as
`bunx alxia-react-router reveal-server`. It prints its usage and exits 1.

**Fix:** `bunx alxia-react-router reveal`, or `--help` for the usage.

### `alxia-react-router: unknown option … for reveal.`

**When:** `reveal` is given an option other than `--force` or `--help`,
such as react-router-hono-server's `reveal file` or `reveal folder`. It
prints its usage and exits 1.

**Fix:** `bunx alxia-react-router reveal` writes the one server file the
plugin reads. For a server in a folder of its own, name it first,
`alxia({ entry: 'app/server/index.ts' })`, then run `reveal`: it writes
there.

### `error: GET https://registry.npmjs.org/alxia-react-router - 404`

**When:** `bunx alxia-react-router reveal` runs in a project where
`@softistx/alxia-react-router` is not installed.

**Why:** `bunx` looks for the bin in `node_modules/.bin`, then for an npm
package of the bin's name. The bin is `@softistx/alxia-react-router`'s, and no
package is named `alxia-react-router`.

**Fix:** install the package, then run the bin:

```sh
bun add @softistx/alxia @softistx/alxia-react-router
bunx alxia-react-router reveal
```

### `alxia-react-router: build/server/index.js does not exist. Run react-router build before vite preview.`

With another `buildDirectory` or `serverBuildFile`, the message names
that file.

Under `vite preview`, every request is a 500 with this text, and Vite's
terminal prints it.

**When:** the preview server starts before a build, or after
`build/server/index.js` was removed.

**Why:** under the plugin, the preview serves the built server, and there
is none yet.

**Fix:** build, then preview:

```sh
bun run build
bunx --bun vite preview
```

The next request after the build loads it, with no restart.

### `alxia-react-router: build/server/index.js is not alxia's server: its default export has no fetch. …`

With another `buildDirectory` or `serverBuildFile`, the message names
that file.

```text
alxia-react-router: build/server/index.js is not alxia's server: its default export has no fetch. Build it with alxia() in vite.config.ts's plugins, then run vite preview again.
```

**When:** under `vite preview`, the build in `build/` was made without
`alxia()`: before the plugin was added, or with another Vite config.

**Why:** React Router's own server build exports the routes and no app.
The plugin hands each request to the default export's `fetch`, which only
a build made with the plugin has.

**Fix:** add `alxia()` to `vite.config.ts`'s plugins, run `bun run build`,
then restart `vite preview`: a build already loaded is not read again.

### `warn: incorrect peer dependency "typescript@5.9.3"`

`bun add @softistx/alxia @softistx/alxia-react-router` prints it in the official
template.

**Why:** the template ships TypeScript 5.9, and alxia's packages declare
`typescript` 6 or 7 as a peer: their declarations are tested with those.
The template's own code, with a server file and typed loaders, typechecks
under 5.9 too.

**Fix:** none is needed to run. To silence it, and typecheck with what
alxia is tested on:

```sh
bun add -d typescript@^6
```

### `Module "…" has been externalized for browser compatibility, imported by "…"`

`react-router build` warns it while building the client, for
`Module "bun:sqlite"` or `Module "bun"`. What follows depends on Vite:

- **Vite 7** then fails the build:

  ```
  RollupError: app/routes/todos.tsx (1:9): "Database" is not exported by "__vite-browser-external", imported by "app/routes/todos.tsx".
  ```

- **Vite 8** builds, and the page fails in the browser instead, with
  `TypeError: … is not a constructor` or `… is not a function` once it
  hydrates.

**Why:** a route module imports one of Bun's modules, `bun` or `bun:*`,
and uses it outside its `loader` and `action`, in the component or at the
module's top level. React Router keeps that code in the client build, for
the browser, which has no such module. The server build leaves Bun's
modules external ([Built for Bun](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/how-it-works.md#built-for-bun));
the client build cannot.

**Fix:** use them only in the server's code: in `loader` and `action`, or
in a `.server.ts` module, which React Router keeps out of the client.

```ts
// app/db.server.ts
import { Database } from 'bun:sqlite';

export const db = new Database(':memory:');
```

```tsx
// app/routes/todos.tsx
import { db } from '../db.server';

export function loader() {
	return { version: db.query('select sqlite_version() as v').get() };
}
```

### `error: lockfile had changes, but lockfile is frozen`

`docker build` stops at `RUN bun install --frozen-lockfile`, followed by
`note: try re-running without --frozen-lockfile and commit the updated lockfile`.

**Why:** the `Dockerfile` installs exactly what `bun.lock` records, and
`package.json` asks for something it does not: a dependency added or
changed by hand, without `bun install`.

**Fix:** update the lockfile, commit it, and build again:

```sh
bun install
git add bun.lock
docker build -t my-app .
```

### `EACCES: permission denied, open '/app/…'`

The container starts, then a write fails: `Bun.write` gives this, and
`new Database('/app/data.sqlite')` gives
`SQLiteError: unable to open database file`.

**Why:** the `Dockerfile` runs the server as the image's `bun` user, not
root, and `/app` is root's: the user reads the build and cannot write
beside it.

**Fix:** write to a directory the user owns, a volume for what must
outlive the container:

```dockerfile
# Dockerfile, before USER bun
RUN mkdir /data && chown bun:bun /data
VOLUME /data
```

```ts
const db = new Database('/data/app.sqlite');
```

### `error: Cannot find package '…' from '/app/build/server/index.js'`

`bun build/server/index.js`, in the container or from a copy of `build/`
alone, stops at startup. For a package loaded with `require`, the message
can read `Cannot find module '…'`. Or it starts, and a request fails with
`ENOENT: no such file or directory, open '/app/build/…'`.

**When:** the image holds `build/` alone, as the template's `Dockerfile`
copies it, and the server imports a package that is not inside
`build/server/index.js`:

- the app keeps it external with `ssr.external`, and the image has no
  `node_modules`;
- or the build bundled it, but it reads a file of its own folder at
  runtime (`new URL('./data.json', import.meta.url)`), or loads a native
  addon (a `.node` file), neither of which bundling carries along.

The image runs `bun --no-install`: without the flag, Bun finds no
`node_modules` and fetches the missing package from npm at startup, at
whatever version npm has, instead of failing.

**Why:** under `react-router build` the plugin bundles every package into
`build/server/index.js` ([Self-contained](guide/how-it-works.md#self-contained)), so
the image needs no `node_modules`. What stays outside the file must be
installed beside it.

**Fix:** keep the package external, and give the image the production
dependencies:

```ts
// vite.config.ts
export default defineConfig({
	ssr: { external: ['sharp'] },
	plugins: [reactRouter(), alxia()],
});
```

```dockerfile
# Dockerfile, before the build stage
FROM oven/bun:1.5.0 AS production-dependencies
WORKDIR /app
COPY package.json bun.lock* bunfig.toml* ./
RUN bun install --frozen-lockfile --production

# Dockerfile, in the final stage, beside build/
COPY --from=production-dependencies /app/node_modules ./node_modules
```

`grep '^import' build/server/index.js` lists what the build still
imports: `node:*`, `bun`, `bun:*` and the packages `ssr.external` names.

The image runs on `oven/bun:1.5.0-alpine`, whose C library is musl. A native
addon built for glibc alone then stops it with
`… is linked against glibc (DT_NEEDED …), but this Bun build uses musl.`:
put the final stage back on `oven/bun:1.5.0`
([`@softistx/alxia-create`'s troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/create/docs/troubleshooting.md#error--is-linked-against-glibc-dt_needed-libmso6-but-this-bun-build-uses-musl)).

### `TypeError: defineWorkerContract(): cachePrefix must be a non-empty name, …`

The full message is `defineWorkerContract(): cachePrefix must be a non-empty
name, such as 'my-app'; got ''.`, or `… must not end with '-', which the
contract adds; got 'my-app-'. Use 'my-app'.`

**Why:** every cache name is `<prefix>-<kind>-<version>`, and the worker
deletes the caches shaped `<prefix>-<kind>-<version>`. An empty prefix would own
every cache of the origin, and a trailing dash would be doubled.

**Fix:** pass the app's own name, without the dash:

```ts
import { defineWorkerContract } from '@softistx/alxia-react-router/pwa';

export const workerContract = defineWorkerContract({ cachePrefix: 'my-app' });
```

### `TypeError: defineWorkerContract(): cacheVersion must be a non-empty name without '-', …`

The full message is `defineWorkerContract(): cacheVersion must be a
non-empty name without '-', such as 'v2'; got 'v1-beta'.`

**Why:** every cache name is `<prefix>-<kind>-<version>`, and the contract
tells a version from the rest of the name by its dashes. A version with a `-`
(or an empty one) would make the name ambiguous.

**Fix:** use a name with no dash, such as `'v2'` or `'2026'`:

```ts
import { defineWorkerContract } from '@softistx/alxia-react-router/pwa';

export const workerContract = defineWorkerContract({
	cachePrefix: 'my-app',
	cacheVersion: 'v2',
});
```

### `parseBrowserManifest(): not React Router's browser manifest …`

The full message ends with `(build/client/assets/manifest-*.js).`

**Why:** the source holds no `{ … }` object. The build script read another
file, an empty one, or the build has not run.

**Fix:** run `react-router build` first, then read the file named
`manifest-<hash>.js` in `build/client/assets`, not the server's manifest:

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { parseBrowserManifest } from '@softistx/alxia-react-router/pwa';

const assets = 'build/client/assets';
const file = readdirSync(assets).find((name) => /^manifest-.*\.js$/.test(name));
if (!file) throw new Error('Run react-router build first.');
export const manifest = parseBrowserManifest(readFileSync(`${assets}/${file}`, 'utf8'));
```

### `error: Cannot find package 'react' from '…/@softistx/alxia-react-router/dist/pwa/react/index.js'`

**Why:** `@softistx/alxia-react-router/pwa/react` imports `react`, an optional peer of
the package, so nothing installs it for you. An app with no `react` does not
need the subpath; a build script or the worker importing it by mistake meets
this message too.

**Fix:** add `react` where the page is built (`bun add react`), and import
`/pwa/react` from the page alone. The worker and a build script import
`@softistx/alxia-react-router/pwa`, which imports nothing.

### `usePushSubscription: no service worker is registered; register the service worker first`

**When:** `subscribe(vapidPublicKey)` from `usePushSubscription()` is called
on a page where no service worker is registered. The permission prompt is
not shown.

**Why:** Web Push subscribes through the worker's registration, and
`subscribe` checks for one before it asks the user, so nobody is prompted
for a subscription that cannot be made. `useServiceWorker()` registers only
when `enabled` is true (the app passes `import.meta.env.PROD`), so under
`react-router dev` there is no worker.

**Fix:** call `useServiceWorker({ enabled: import.meta.env.PROD })` in the
root route, and try push on a production build (`react-router build`, then
start the server). Built with `push: true` in `startWorker()`, the worker
also shows the notices it receives.

### `error: Cannot find package 'isbot' from '…/@softistx/alxia-react-router/dist/entry/index.js'`

**When:** a request with a user agent reaches `entry.server.tsx` re-exporting
`@softistx/alxia-react-router/entry` (or a `createEntry()` with no `isBot` option).

```text
error: Cannot find package 'isbot' from '/app/node_modules/@softistx/alxia-react-router/dist/entry/index.js'
```

**Why:** with no `isBot` option, `/entry` asks `isbot` whether a request
comes from a crawler, which then gets the whole page, and imports it on the
first request that needs it. `isbot` and `react-dom` are optional peers of
the package, so nothing installs them for you. React Router's templates
install both; an app made another way may not.

**Fix:** add them where the server is built and run:

```sh
bun add isbot react-dom
```

Or give the `isBot` option, which replaces the check: `isbot` is then never
imported, and only `react-dom` is needed.

### `error: Cannot find package '@softistx/alxia-proxy' from '…/@softistx/alxia-react-router/dist/mcp/index.js'`

**When:** the server starts with `mcpRelay` imported from `@softistx/alxia-react-router/mcp`.

```text
error: Cannot find package '@softistx/alxia-proxy' from '/app/node_modules/@softistx/alxia-react-router/dist/mcp/index.js'
```

**Why:** `/mcp` relays through `@softistx/alxia-proxy`, an optional peer of the package, so nothing installs it for you. Apps that never import `/mcp` do not need it.

**Fix:** add it where the server is built and run:

```sh
bun add @softistx/alxia-proxy
```

### `TypeError: proxy(): the target must be an absolute URL, http:// or https://; got "…"`

**When:** the server starts, and `mcpRelay`'s `api` is not an absolute `http://` or `https://` URL (a path, a host with no scheme, an empty string from a missing environment variable).

**Why:** the relay builds its forwarders when `mcpRelay` is called, and `@softistx/alxia-proxy` refuses the target then.

**Fix:** give the API's origin with its scheme:

```ts
mcpRelay({ api: 'https://api.example.com', secret })
```

### `TypeError: proxy(): timeout must be a number of milliseconds above 0; got …`

**When:** the server starts, and `mcpRelay`'s `timeout` is `0`, negative, `NaN` or not a finite number.

**Fix:** pass a positive number of milliseconds, or leave `timeout` out for the 60 000 ms default.

### `buildWorker(): the precache is N files, X MB, past the Y MB cap`

```text
buildWorker(): the precache is 388 files, 9.7 MB, past the 4.0 MB cap.
```

**Why:** a worker precaches the app shell, and the build refuses a precache
past `maxPrecacheBytes` (4 MiB by default): a heavy precache keeps the worker
installing for seconds on a phone. A missing `precacheFiles` entry fails the
build too, naming the file.

**Fix:** trim `precacheAssets`, `precacheFiles` or `precacheRoutes`
(`'shell'` is the default, `'root'` is lighter), or raise the cap:

```ts
alxia({ worker: { maxPrecacheBytes: 6 * 1024 * 1024 } });
```

### `startWorker(): no precache list. …`

**Why:** the full message ends "Build this worker with `alxia()` from
`@softistx/alxia-react-router/vite` (`app/service-worker.ts`) or `buildWorker()` from
`@softistx/alxia-react-router/pwa/build`, which write it in." `startWorker` precaches
the list the build defines in the bundle (`globalThis.__ALXIA_PRECACHE__`);
a worker bundled by anything else has none, and the page would install a
worker that precaches nothing.

**Fix:** either build the worker with the build that writes the list
(`alxia()` or `buildWorker()`), or pass the list yourself, which works for a
worker bundled any other way:

```ts
startWorker({
	contract,
	precache: [{ url: '/offline.html', revision: 'v1' }],
});
```

`precache` wins over the list the build wrote. A bundle of your own may
instead define `globalThis.__ALXIA_PRECACHE__`.

### `TypeError: startWorker(): contract is required: …`

**Why:** the full message continues "pass `defineWorkerContract({ cachePrefix })`
from `@softistx/alxia-react-router/pwa`." The worker's cache names, its offline page
and its URL come from the contract the page shares, so there is no default.

**Fix:**

```ts
// file: app/service-worker.ts
import { defineWorkerContract } from '@softistx/alxia-react-router/pwa';
import { startWorker } from '@softistx/alxia-react-router/pwa/worker';

startWorker({ contract: defineWorkerContract({ cachePrefix: 'my-app' }) });
```

### `error: Could not resolve: "workbox-core". Maybe you need to "bun install"?`

**Why:** `@softistx/alxia-react-router/pwa/worker` imports six `workbox-*` packages,
optional peers of the package, so nothing installs them for you. They are
bundled into the worker, never loaded at run time.

**Fix:** add them as development dependencies:

```sh
bun add -d workbox-core workbox-expiration workbox-navigation-preload \
  workbox-precaching workbox-routing workbox-strategies
```

The `buildWorker()` messages below are the ones a script of your own sees.
Under `alxia()` each of them begins with `alxia-react-router: `.

### `buildWorker() runs on Bun: it is running on Node`

```text
buildWorker() runs on Bun: it is running on Node. Run it with bun, or run react-router build with bun --bun.
```

**When:** a script of your own calls `buildWorker()` and runs on Node. Under
`alxia()` the check comes first and reads
[`… is running on Node, and the worker is bundled by Bun.build`](#alxia-react-router--is-running-on-node-and-alxias-server-runs-on-bun-).

**Why:** the worker is bundled with `Bun.build`, which Node does not have.

**Fix:** run the script with `bun scripts/build-worker.ts`, or
`react-router build` as `bun --bun react-router build`.

### `buildWorker(): app/service-worker.ts does not exist.`

```text
buildWorker(): app/service-worker.ts does not exist.
```

**Why:** `file` is read from `root` (`process.cwd()` by default), not from the
script's folder. Under `alxia()` the message begins
`alxia-react-router: buildWorker(): …`.

**Fix:** pass the path relative to the project root, or pass `root`.

### `buildWorker(): expected one React Router browser manifest`

```text
buildWorker(): expected one React Router browser manifest, build/client/assets/manifest-*.js, found 0. Run react-router build first.
```

The message ends `found 2` when two are left.

**Why:** the precache list is read from React Router's browser manifest,
which `react-router build` writes. None means the build did not run, or
`client` is wrong. Two mean a stale build folder.

**Fix:** run `react-router build` first, check `client`, and delete `build/`
when two manifests are left.

### `buildWorker(): build/client/offline.html does not exist`

```text
buildWorker(): build/client/offline.html does not exist. Add public/offline.html, or pass offline: false (`worker: { offline: false }` in alxia()), or pass the app's contract (`worker: { contract }` in alxia()).
```

**Why:** the offline page is precached by default and is read from the client
build, where `public/offline.html` is copied. The build reads the contract's
`offlineUrl` from the `contract` option, and the worker from the contract it
is given: two objects can disagree.

**Fix:** add the page to `public/`, or pass `offline: false` for a worker with
no offline page. If the contract's `offlineUrl` is another path, pass the same
contract object to the build (`alxia({ worker: { contract } })`, or
`buildWorker({ contract })`).

### `buildWorker(): … is outside ….`

```text
buildWorker(): /../service-worker.js is outside /app/build/client.
```

**Why:** the contract's `serviceWorkerUrl` or `offlineUrl` is joined onto the
client build, and the result leaves it, or is the client build itself (`/`).
The build refuses to write or read a file there. It also refuses an absolute
URL (`https://example.com/sw.js`), a protocol-relative one (`//host/sw.js`) and
one that does not start with `/`, since none names a file of the build.

**Fix:** use a root-relative URL inside the site, such as
`/service-worker.js`, in the contract.

### `buildWorker(): Bun.build failed:`

```text
buildWorker(): Bun.build failed:
```

Bun's logs follow the message.

**Why:** the worker's source or one of its imports did not bundle: a missing
`workbox-*` package, a wrong import path.

**Fix:** read the first log line. The six `workbox-*` packages are optional
peers, installed as
[`Could not resolve: "workbox-core"`](#error-could-not-resolve-workbox-core-maybe-you-need-to-bun-install)
shows.

### `Cross-site request refused`

**When:** an action calls `requireSameSite(request)` (a native form post), reads its body with `readJson` or `readInput` (from
`jsonActions()`), or runs one of `/session`'s steps (`signInStep`,
`readCodeInput`, `linkArgs`, `spendToken`, `landByLink`, `afterReset`,
`requestLink`, the step-up's `request` and `confirm`, `landReplacing`,
`revokeSession`, `signIn.guard`), and the page's post answers 403 with this
text. The session steps refuse before they read the body.

**Why:** the request carried an `Origin` other than the app's own, or a
`Sec-Fetch-Site` that is neither `same-origin` nor `none`. That is what a
post from another site looks like, so it is refused before the body is read.
The usual honest cause is that the app's origin is not the one the request
reaches: see [Behind a TLS proxy every action answers 403](#behind-a-tls-proxy-every-action-answers-403). `requireSameSite(request, { origin })` takes the public origin like `jsonActions({ origin })`.

**Fix:** if the post comes from another site, nothing: the refusal is the
point. If it comes from your own page, give `jsonActions` the origin your
users see:

```ts
export const { readJson } = jsonActions({
	origin: 'https://app.example.com',
});
```

### `Expected a JSON body`

**When:** an action answers 415 with this text.

**Why:** `readJson` takes only `application/json`. A native form post
(`application/x-www-form-urlencoded` or `multipart/form-data`), a
`text/plain` body and a request with no content type are refused, since only
JSON needs a preflight from another site.

**Fix:** post from `useJsonFetcher`, which sets the content type
(`encType: 'application/json'`), or set `Content-Type: application/json` on
your own `fetch`. For an action that a native form also posts to before the
page hydrates, call `requireJsonPost(request)` first: it sends that post back
to its page, which then posts JSON.

```ts
const { requireJsonPost, readJson } = jsonActions();

export async function action({ request }: Route.ActionArgs) {
	requireJsonPost(request);
	const body = await readJson(request);
	// …
}
```

### `Malformed JSON body`

**When:** an action answers 400 with this text.

**Why:** the request declared `application/json`, but `request.json()` could
not parse the body: it is empty, truncated, or not JSON at all (a form's
`FormData` posted with the JSON content type, for example).

**Fix:** post an object through `useJsonFetcher`'s `post(body)`, or
`JSON.stringify` the body of your own `fetch`. Do not set the content type by
hand on a `FormData` body.

### `The form sent an input the API would refuse`

**When:** an action that reads its body with `readInput(request, schema)`
answers 400 with this text.

**Why:** the body was JSON, but its `input` field did not pass the schema: it
is missing, or one of the checks failed. `readInput` reads `{ input }`, not
the whole body, and it answers a bare 400 on purpose: the schema is the API's
own input, so a form that passed its own checks never gets here.

**Fix:** post `{ input: … }`, and make the form's checks the schema's. To see
what the schema refused while you debug, call it yourself:

```ts
const body = (await readJson(request)) as { input?: unknown };
const result = await schema['~standard'].validate(body.input);
console.log(result.issues);
```

### `alxia-react-router: the error catalogue (…) was not read`

**When:** the server logs this line (with the error after it, at the level of
`log.error`) while a language's catalogue is read for the first time, and the
refusals in that language read in the API's own words.

**Why:** the app's `read(language)` threw: the API was down, slow past its own
timeout, or answered an error. The catalogue keeps no partial result. It tries
again once `retryMs` (5 seconds by default) has passed since the failure, on
the next request that asks for that language; one read is in flight at a time.

**Fix:** read the error that follows the line. Once the API answers, the next
request after the delay reads the catalogue and the refusals are worded; no
restart is needed. To see the calls, give `createErrorCatalogue` a `log`
that records them.

### `alxia-react-router: the error catalogue was not checked, keeping what is held`

**When:** the server logs this line (with the error after it) once a held
catalogue is older than the TTL and the check of the versions failed.

**Why:** `versions()` threw. The catalogue keeps serving the messages it
holds, which may be stale, and asks again after `retryMs` instead of after a
whole TTL.

**Fix:** read the error that follows. Nothing to restart: when the API
answers, the check goes on and re-reads the languages whose version moved.
If it repeats while the API is up, check that `versions()` returns a version
for every language in `languages`: a language missing from its answer is read
again at each check.

### `alxia-react-router: the error catalogue was not warmed`

**When:** the server logs this line at startup, after `warm()`.

**Why:** `warm()` reads every language without holding the boot back, and
the promise it started rejected. The reads themselves report their failures
(`the error catalogue (…) was not read`), so this line means something else
threw.

**Fix:** read the error that follows. The first request that asks for a
language reads it anyway, so the server is not left without a catalogue.

### `alxia-react-router: ttlMs threw, using retryMs`

**When:** the server logs this line (with the error after it) each time the
catalogue reads its TTL and the `ttlMs` getter throws.

**Why:** `ttlMs` is a getter of the app's, such as one that reads a setting,
and it threw. The catalogue does not let it break a request: it uses
`retryMs` as the TTL for that read, so the held messages are still served
and the versions are checked again soon.

**Fix:** read the error that follows and fix the getter, or pass a number.

```ts
const catalogue = createErrorCatalogue({
	// …
	ttlMs: () => settings.catalogueTtlMs ?? 60_000,
});
```

### `alxia-react-router: ttlMs is not a duration, using retryMs`

**When:** the server logs this line each time the catalogue reads its TTL and
`ttlMs` is not a finite number of at least 0: `NaN`, `Infinity`, a negative
number, or a value that is not a number, such as the string a setting
returned.

**Why:** a TTL that is not a duration would never expire a held catalogue
(`Infinity`) or make every comparison false (`NaN`). The catalogue treats it
like a getter that threw: it uses `retryMs` for that read.

**Fix:** pass a number of milliseconds, converted where the setting is read:

```ts
const catalogue = createErrorCatalogue({
	// …
	ttlMs: () => Number(process.env.CATALOGUE_TTL_MS ?? 60_000),
});
```

### `TypeError: createErrorCatalogue(): needs at least one language.`

**When:** the server starts, or the module that calls `createErrorCatalogue`
is imported.

**Why:** `languages` is empty, usually a list built from an environment
variable or a config that was not set.

**Fix:** pass the languages the app serves, the same list the page's
translator knows:

```ts
const catalogue = createErrorCatalogue({
	messages: apiMessages,
	languages: ['en', 'fr'],
	// …
});
```

### `<api>: <operation> (request <id>) answered <status> <code>`

Logged by `apiCallFailure` (a warning for a 4xx, an error for a 5xx), after the
`api` the app gave it, when the
API refused a call with a GraphQL body, or answered a status that is passed
through, such as a 404, which has no `<code>`. For example
`my-api https://api.example.com/graphql: Todos (request r-1) answered 403 todos.errors.forbidden`.

**Why:** the API answered, and refused: `<status>` and `<code>` are the
`ApiError`'s. A 4xx is expected (a forbidden page, a missing record), which is
why it is a warning. The `(request …)` part is there only if the API sent an
`x-request-id` and your code passed it as `requestId`; without it the line
carries no id and an error page can show none.

A refusal without a `<code>` can end with `at <path>`, the field of the first
error (list positions as `[]`), and with
`: Cannot return null for non-nullable field <Type>.<field>.` or
`: Cannot query field "<field>" on type "<Type>".`. The first means the API had
nothing for a field its schema promises: fix its resolver, or the data it
reads. The second means the app's operation and the API's schema differ:
regenerate the operations against the deployed schema, or deploy the API that
has the field. No other message is logged, since it can quote user input: find
it in the API's own log, by the request id.

**Fix:** nothing to fix in the package. To find the API's own log line, search
for the id. To get the id in the line, pass `requestId: requestIdOf(response)`
from the `fetch` the client calls:

```ts
import { apiCallFailure, requestIdOf } from '@softistx/alxia-react-router/errors';

let requestId: string | undefined;
const send = async (request: Request) => {
	const response = await fetch(request);
	requestId = requestIdOf(response);
	return response;
};

export const failed = (error: unknown) =>
	apiCallFailure(error, { api: 'my-api', requestId });
```

### `<api>: <operation> (request <id>) answered <status> without GraphQL`

Logged as an error by `apiCallFailure`, and the loader gets a 503 `Response`
with no body (the reason is in the log).

**Why:** the API, or a gateway in front of it, answered a status that is not
401, 403 or 404 with a body that is not GraphQL (an HTML 502 page, a 429
from a rate limiter). The log line's second argument is that body.

**Fix:** read the body in the log and fix the gateway. If a status such as 429
should reach the page as its own, name it:

```ts
import { apiCallFailure } from '@softistx/alxia-react-router/errors';

export const failed = (error: unknown) =>
	apiCallFailure(error, {
		api: 'my-api',
		passedThrough: new Set([401, 403, 404, 429]),
	});
```

### `<api>: <operation> (request <id>) unreachable`, `timeout` or `invalid-response`

Logged as an error by `apiCallFailure`, and the loader gets a 503 `Response`
with no body (the reason is in the log line).

**Why:** `@softistx/graphql-client` could not get an answer: `unreachable` is a
refused connection or a DNS failure, `timeout` is a call past the deadline the
app gave it, and `invalid-response` is an answer that is no GraphQL response
(a 2xx with no `data`, garbled JSON). The log line's second argument is the
cause.

**Fix:** check the API's address and that it is up. For a `timeout`, the call's
`timeout` option is the app's, not the package's. The 503 reaches the error
page through `routeError`, which words it with the request id when there is
one.

### `<api>: <operation> (request <id>) aborted`

Logged as an error by `apiCallFailure`, and the loader gets a 503 `Response`.

**Why:** the `signal` you passed was aborted, so the visitor closed the tab or
navigated away, and the call failed with whatever error that produced. Nobody
sees the 503.

**Fix:** none. To keep it out of the logs, test `request.signal.aborted` in
your own `catch` before calling `apiCallFailure`.

### `TypeError: sessionCookies(): the … name "…" is not a cookie name (an RFC 6265 token: …). Pass a name such as "my-app_session".`

```
TypeError: sessionCookies(): the session name "Bad Name" is not a cookie name (an RFC 6265 token: letters, digits and ! # $ % & ' * + - . ^ _ ` | ~). Pass a name such as "my-app_session".
```

**When:** the server starts, or the module that calls `sessionCookies` is imported.

**Why:** `session` or `challenge` is empty or holds a character a cookie name cannot, such as a space, a semicolon, a comma or `=`. The message says which of the two (`session` or `challenge`) it is. A name from an environment variable that was not set is the usual cause.

**Fix:** pass a plain name, such as the app's name and the role:

```ts
import { sessionCookies } from '@softistx/alxia-react-router/session';

export const cookies = sessionCookies({
	session: 'my-app_session',
	challenge: 'my-app_challenge',
	secure: !import.meta.env.DEV,
});
```

### `TypeError: sessionCookies(): the … name "…" already carries a prefix. Pass the base name: the package adds __Host- (session) or __Secure- (challenge) when secure is true.`

```
TypeError: sessionCookies(): the session name "__Host-my-app_session" already carries a prefix. Pass the base name: the package adds __Host- (session) or __Secure- (challenge) when secure is true.
```

**When:** the server starts, or the module that calls `sessionCookies` is imported.

**Why:** the name starts with `__Host-` or `__Secure-`. The package adds the prefix itself when `secure` is `true` and drops it when `secure` is `false` (development over plain HTTP, where a prefixed cookie would be refused); a name that carries it would be doubled or stuck in development.

**Fix:** pass the base name: `'my-app_session'`, not `'__Host-my-app_session'`. The name the browser sees is in `cookies.names`. If the app reads or clears the cookie elsewhere by its full name, read it from `cookies.names.session`.

### `TypeError: sessionCookies(): challengeHostPrefix needs challengePath: "/" (a __Host- cookie must have Path=/); got ….`

```
TypeError: sessionCookies(): challengeHostPrefix needs challengePath: "/" (a __Host- cookie must have Path=/); got "/sign-in".
```

**When:** the server starts, or the module that calls `sessionCookies` is imported.

**Why:** `challengeHostPrefix: true` names the challenge `__Host-<name>`, and browsers refuse a `__Host-` cookie that is not `Path=/`. The default `challengePath` is `/sign-in`.

**Fix:** pass `challengePath: '/'` with it: `sessionCookies({ session, challenge, challengePath: '/', challengeHostPrefix: true, secure })`.

### `TypeError: sessionCookies(): challengeSeconds must be a positive integer; got ….`

```
TypeError: sessionCookies(): challengeSeconds must be a positive integer; got 0.
```

**When:** the server starts, or the module that calls `sessionCookies` is imported.

**Why:** `challengeSeconds`, the most the second-factor challenge's cookie lives, is `0`, negative, fractional or `NaN` (a lifetime read from an environment variable that is empty gives `NaN`). With `0` the browser would drop the cookie at once and the code page would never find its challenge.

**Fix:** pass whole seconds above 0, or leave it out for the default of 300, the lifetime of an `@softistx/janus` challenge. A longer value gains nothing: the cookie also ends with the challenge itself.

### `TypeError: sessionCookies(): challengePath must start with "/" and hold no ";" or control character; got ….`

```
TypeError: sessionCookies(): challengePath must start with "/" and hold no ";" or control character; got "sign-in".
```

**When:** the server starts, or the module that calls `sessionCookies` is imported.

**Why:** `challengePath`, where the browser sends the challenge cookie, is a relative path such as `'sign-in'` (a cookie's `Path` must be absolute, or the browser ignores it), or it holds a `;` or a control character, which would open another attribute of the `Set-Cookie` header.

**Fix:** pass the path of the sign-in pages with its leading slash. The default is `'/sign-in'`, which covers `/sign-in` and the pages under it; not `/sign-in/code` alone, since a client navigation fetches `/sign-in/code.data`, which that path would not match.

### `TypeError: sessionCookies(): sameSite must be "lax", "strict" or "none"; got ….`

```
TypeError: sessionCookies(): sameSite must be "lax", "strict" or "none"; got "sometimes".
```

**When:** the module that calls `sessionCookies`, `signedSession` or `serializeCookie` is imported (the message starts with that function's name).

**Why:** `sameSite` is one of the three values, in lower case.

**Fix:** pass `'lax'` (the default), `'strict'` or `'none'`.

### `TypeError: sessionCookies(): sameSite "none" needs secure: true, since a browser drops a SameSite=None cookie without Secure.`

**When:** `sameSite: 'none'` with `secure: false` (development over plain HTTP).

**Why:** a browser drops a `SameSite=None` cookie that is not `Secure`.

**Fix:** use `'lax'` or `'strict'` in development, for example `sameSite: import.meta.env.DEV ? 'lax' : 'none'`.

### `TypeError: signedSession(): secret must be a string of at least 32 characters.`

**When:** the module that calls `signedSession` is imported, often because the secret's environment variable is unset and `?? ''` gave an empty string.

**Why:** an HMAC key shorter than 32 characters is guessable.

**Fix:** set the variable to a random value of 32 characters or more (`openssl rand -base64 32`). Changing it later signs every operator out.

### `TypeError: signedSession(): the name "…" must be an RFC 6265 token without a __Host- or __Secure- prefix; …` or `maxAge must be a positive integer of seconds; got ….`

**When:** the module that calls `signedSession` is imported.

**Why:** the name is not a cookie name or already carries a prefix (the package adds `__Host-` when `secure`), or `maxAge` is not a positive whole number of seconds.

**Fix:** pass a base name such as `'my-app_operator'` and `maxAge: 8 * 60 * 60`.

### `TypeError: createSignInThrottle(): … must be a positive integer; got ….` or `… must be a positive integer or 0; got ….`

**When:** the module that calls `createSignInThrottle` is imported (the message names the option: `max`, `windowMs`, `maxKeys`, `globalMax`, `globalWindowMs`, `maxDelayMs`, `maxConcurrentVerifies` or `maxQueuedVerifies`).

**Why:** the option is not a whole number above 0 (`maxQueuedVerifies` may be 0, and then the message ends `or 0`), often a value read from the environment as a string or `NaN`.

**Fix:** convert it first, `max: Number(process.env.SIGNIN_MAX ?? 5)`.

### `TypeError: createSignInThrottle(): globalMode must be 'refuse' or 'delay'; got ….`

**When:** the module that calls `createSignInThrottle` is imported.

**Why:** `globalMode` is neither `'refuse'` (the default) nor `'delay'`, often a value read from the environment or a typo.

**Fix:** pass one of the two: `globalMode: 'delay'`. See [the delay-only global bucket](guide/session.md#a-delay-only-global-bucket).

### `TypeError: signInFlow(): paths.… must be a path of this site with no query or fragment, starting with a single "/"; got ….`

```
TypeError: signInFlow(): paths.secondFactor must be a path of this site with no query or fragment, starting with a single "/"; got "sign-in/code".
```

**When:** the server starts, or the module that calls `signInFlow` is imported.

**Why:** `paths.signIn` or `paths.secondFactor` (the message names which) is relative, empty, starts with `//` or `/\`, which a redirect reads as another site, or holds a query (`?`) or a fragment (`#`), which the flow appends to (`?next=`, `?signed-out=1`). The flow redirects to these paths.

**Fix:** pass the page's path with its leading slash, or leave `paths` out for `/sign-in` and `/sign-in/second-factor`:

```ts
import { signInFlow } from '@softistx/alxia-react-router/session';

export const signIn = signInFlow({
	// …
	paths: { secondFactor: '/sign-in/code' },
});
```

### `TypeError: signInPath(): options.path must be a path of this site with no query or fragment, starting with a single "/"; got ….`

```
TypeError: signInPath(): options.path must be a path of this site with no query or fragment, starting with a single "/"; got "//evil.test".
```

**When:** the app calls `signInPath(next, { path })`, in a loader or at startup.

**Why:** `path` replaces `/sign-in` and the function adds `?next=…` to it, so it must be a path of this site: relative, empty, starting with `//` or `/\` (which a redirect reads as another site), or holding a query (`?`) or a fragment (`#`) is refused. The message prints the path only up to its `?` or `#`.

**Fix:** pass the page's path with its leading slash, and put parameters in `query`:

```ts
import { signInPath } from '@softistx/alxia-react-router/session/model';

signInPath('/orders', { path: '/login', query: { expired: '1' } });
```

### `TypeError: signInFlow(): json must come from jsonActions(), which carries the site check every step runs; this object has none (a hand-made double?). Pass the app's jsonActions({ origin }) instance, or a spread copy of it.`

```
TypeError: signInFlow(): json must come from jsonActions(), which carries the site check every step runs; this object has none (a hand-made double?). Pass the app's jsonActions({ origin }) instance, or a spread copy of it.
```

**When:** the server starts, or the module that calls `signInFlow` is imported.

**Why:** every step of the flow runs the same guard first (a native form post goes back to its page, a JSON post from another site is a 403). The guard's rule lives on the instance `jsonActions()` returns, under a registered symbol. A hand-made object with `readJson`, `requireJsonPost` and `readInput` has none, so the steps could not refuse another site.

**Fix:** pass the app's `jsonActions({ origin })` instance, or a spread copy of it, which keeps the rule:

```ts
import { jsonActions } from '@softistx/alxia-react-router/errors';

export const json = jsonActions({ origin: () => process.env.APP_ORIGIN });
```

### `TypeError: signInFlow(): the code "…" is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.`

```
TypeError: signInFlow(): the code "auth.errors.invalid-code" is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.
```

**When:** the server starts, or the module that calls `signInFlow` is imported.

**Why:** `codes.invalidCode`, the refusal of a wrong code, also appears in `codes.challengeOver`, the codes that end the challenge. The flow could not tell whether a refused code leaves tries or sends the user back to the password.

**Fix:** list in `challengeOver` the codes of a challenge that is gone (unknown, spent, expired) and keep the wrong-code code out of it:

```ts
signInFlow({
	// …
	codes: {
		invalidCode: 'auth.errors.invalid-code',
		challengeOver: ['auth.errors.invalid-token'],
	},
});
```

### `TypeError: serializeCookie(): the name "…" is not a cookie name (an RFC 6265 token).`

```
TypeError: serializeCookie(): the name "a b" is not a cookie name (an RFC 6265 token).
```

**When:** the app calls `serializeCookie` for a cookie of its own (a language, a preference).

**Why:** the name is empty or holds a space, `;`, `=`, a control character or another character a cookie name cannot. Written as it is, it would break the `Set-Cookie` header or open another attribute, so the package refuses it. `sessionCookies` checks its names the same way, with its own messages.

**Fix:** use a plain name, letters, digits and `- _ .`:

```ts
import { serializeCookie } from '@softistx/alxia-react-router/session';

const header = serializeCookie('my-app_language', 'fr', {
	maxAge: 60 * 60 * 24 * 365,
	secure: !import.meta.env.DEV,
});
```

### `TypeError: serializeCookie(): the path "…" is not a cookie path: it must start with "/" and hold no ";" or control character.`

```
TypeError: serializeCookie(): the path "sign-in" is not a cookie path: it must start with "/" and hold no ";" or control character.
```

**When:** the app calls `serializeCookie` with a `path`, or `sessionCookies` builds its challenge cookie (that one reports a `challengePath` error instead).

**Why:** the `path` is relative, or it holds a `;` or a control character such as a line break, which would end the attribute and let the rest of the string set another one. A path built from a request's URL is the usual source.

**Fix:** pass a path of your own with its leading slash, and never one taken from a request. Leave `path` out for the default, `/`.

### `TypeError: stepUpSteps(): the code "…" is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.`

```
TypeError: stepUpSteps(): the code "auth.errors.invalid-code" is both the wrong-code code (codes.invalidCode) and in codes.challengeOver. A wrong code that leaves tries cannot end the challenge.
```

**When:** the server starts, or the module that calls `stepUpSteps` is imported.

**Why:** `codes.invalidCode`, the refusal of a wrong code, also appears in `codes.challengeOver`, the codes that end the challenge. A wrong code leaves tries (`attemptsLeft`) and the step could not tell it from a challenge that is gone. Passing `challengeOver` replaces the default list, so a list copied from a sign-in's codes is the usual cause.

**Fix:** list in `challengeOver` the codes of a challenge that is gone and keep the wrong-code code out of it:

```ts
stepUpSteps({
	// …
	codes: {
		invalidCode: 'auth.errors.invalid-code',
		challengeOver: ['auth.errors.invalid-token', 'auth.errors.second-factor-state'],
	},
});
```

### `TypeError: stepUpSteps(): onSignedOut: 'sign-in' needs signIn.signInRedirect, which the sign-in given has not.`

```
TypeError: stepUpSteps(): onSignedOut: 'sign-in' needs signIn.signInRedirect, which the sign-in given has not.
```

**When:** the server starts, or the module that calls `stepUpSteps` is imported.

**Why:** `onSignedOut: 'sign-in'` redirects a signed-out user through the sign-in's `signInRedirect`, and the `signIn` given, a hand-written `StepUpSignIn`, does not have it. A `signInFlow(...)` always does.

**Fix:** add `signInRedirect` to the object, or leave `onSignedOut` out and handle the signed-out failure in the app:

```ts
stepUpSteps({
	signIn: { errors, json, attemptsLeft, signInRedirect: (request) => redirect('/sign-in') },
	spent: (language) => t('step-up.spent', {}, language),
	onSignedOut: 'sign-in',
});
```

### `GET https://registry.npmjs.org/@softistx/… - 401`, or `404` on a `@softistx` package

`bun add @softistx/alxia-react-router` (or any `@softistx` package) fails
with a 401, or with `404 Not Found`, although the package exists.

**Why:** the `@softistx` packages are public on npmjs, so a 401 or 404 comes
from the registry your install actually talks to: a mirror or proxy that does
not carry the scope, or an old `[install.scopes]` entry in a `bunfig.toml` or
`~/.bunfig.toml` pointing at another registry.

**Fix:** remove the stale scope entry, or point the scope at npmjs:

```toml
[install.scopes]
"@softistx" = { url = "https://registry.npmjs.org" }
```

### `docs/flows/…: <what is wrong with the front-matter>`

A `FlowFormatError`, thrown by `loadHelpFlows` (at module load) and reported as
a `bad-flow` problem by `help check`. The message starts with the file and, for
a syntax error, the line (`docs/flows/editor.fr.md:4: …`). The text after it is
one of:

- `the file name must be <role>.<lang>.md, e.g. editor.fr.md`: rename the file.
- `the file must start with a "---" front-matter block`, `the front-matter is not closed by a "---" line`.
- `front-matter "id" is required: …`, `"title" is required`, `"roles" is missing`, `"roles" lists at least one role`, `"routes" lists the route ids the flow covers (or set overview: true)`: add the key.
- `unknown front-matter key "x" (known: …)`: a typo, or a key the format does not have.
- `front-matter "roles" must be a list of non-empty strings, e.g. roles: [a, b]`.
- `capture step 5 is not a step of this flow (it has 3)`, `capture "x" needs an "alt" text`, `step 2 has two captures; a step has one`.
- `flow id "x" is already used by …`: ids are unique per language.
- `indent with spaces, not tabs`, `duplicate key "x"`, `expected "key: value", got: …`, `unclosed list: …`: YAML syntax; quote a value that contains ` #`. For quotes, see the quote errors below.

See [the front-matter](guide/help.md#front-matter).

### `bare " inside a double-quoted string (escape it as \" or use typographic quotes): …`

`help check` (and `loadHelpFlows`) reject a double-quoted front-matter value
that holds an unescaped `"`, such as `alt: "A card with an "or" divider"`: a
strict YAML parser (`Bun.YAML.parse`, GitHub's front-matter view) rejects it
too. Escape it (`"A card with an \"or\" divider"`) or use typographic quotes
(`“or”`). A doc that loaded before now fails at startup or build, naming the
file and line.

### `bare ' inside a single-quoted string (double it as '' or use typographic quotes): …`

The same for a single-quoted value: write `'it''s'`, or quote with `"…"`.

### `unknown escape "\q" in a double-quoted string: …`

A double-quoted value supports the YAML 1.2 escapes: `\0 \a \b \t \n \v \f \r \e \" \/ \\ \N \_ \L \P`, an escaped space or tab, and `\xXX`, `\uXXXX` and `\UXXXXXXXX` (a code point up to U+10FFFF). A lone surrogate is refused; a full `😀` pair or `\U0001F600` is fine. Any other backslash sequence, or a hex escape with too few digits, is an error, as in strict YAML.

### `escape "\U00110000" is above U+10FFFF in a double-quoted string: …`

Use a code point of at most U+10FFFF.

### `escape "\uD83D" is a lone surrogate in a double-quoted string; write the character itself or a \U escape: …`

A `\u` or `\U` escape decoded to half of a surrogate pair, which `Bun.YAML.parse` refuses. Write the character itself or one `\U0001F600` escape. A full pair (`\uD83D\uDE00`) is accepted.

### `unterminated escape at the end of a double-quoted string: …`

The value ends with a backslash that escapes nothing (`"abc\"` closes on the quote the backslash escapes). Double the backslash (`"abc\\"`) or drop it.

### `capture file x.1440.light.webp is missing from docs/flows/captures/`

A step cites a capture and one of its four variants is not there. Add
`<name>.<1440|360>.<light|dark>.webp` to `docs/flows/captures/`. `help check`
words it `…: capture x.360.dark.webp is missing from docs/flows/captures/`.

### `route "x" is covered by no flow: cite it in a flow's routes, or add it to the ignore list`

`help check`: a screen route (no children) is cited by no flow, and no layout
above it is either. Write the flow and list the route id (or a layout above it,
which covers every screen under it) in its `routes`, or pass the id to `--ignore` when it is
a resource route or a redirect (`*` matches any run of characters).

### `…: cites route "x", which is not in the route config`

`help check`: a flow cites a route id `routes.ts` no longer has. Ids are the
route's file without its extension, or its `id`; fix the flow or restore the route.

### `ignore "x" matches no route`

`help check`: an `--ignore` entry matches nothing. Remove it.

### `…: the default export must be the route config (an array)`

`help check` imports `app/routes.ts` and awaits its default export. Export the
array (`--routes <file>` for another path). A `routes.ts` that calls
`flatRoutes()` needs Vite's plugin context and cannot be imported this way: pass
the routes to `checkHelp({ config })` instead.

### `too many sign-in attempts from this address` (`rate-limited`)

**When:** a sign-in start answers `429`, or the callback or the Clavix sign-in
page comes back with `rate-limited` (`?sign-in-error=rate-limited`,
`?clavix-error=down`). The routes have a `limit` (`signInLimit` on
`clavixRoutes`) and its `check` refused the visit.

**Why:** the address went over the app's own count. If many unrelated visitors
are refused at once, they reach the app as one address: it runs behind a proxy
that is not declared, so `ip` is the proxy's.

**Fix:** wait for the `Retry-After` delay. A refused callback keeps its cookie
and code, but the redirect replaces its URL: go back to it, or start again. For refusals nobody earned, declare the proxy
(`createServer({ proxy: trustProxy(...) })` or `ip: forwardedIp(...)`), raise
the limit, and group IPv6 by /64. See
[A limit per visitor address](guide/oidc.md#a-limit-per-visitor-address).

### `too many refreshes of this session` (`rate-limited`)

**When:** a loader or an API call throws it once the access token has ended (or
after an API answered `401`), or `onFailure` of `oidc.refresh` gets it. The client has a `sessionLimit` and its
`check` refused the refresh.

**Why:** one copy of the session went over the app's own count. A replayed
cookie does that; so does a limit below what the app's own pages ask for.

**Fix:** wait for `retryAfterSeconds`; the session is kept and works again. If
ordinary use is refused, raise the limit. See
[A limit per session](guide/oidc.md#a-limit-per-session).

### `too many sign-outs of this session: its tokens were not revoked at the provider` (`rate-limited`)

**When:** `onRevokeError` gets it at `logout` (`clavix: revocation skipped
(rate-limited)` in the log of `clavixRoutes` without one of your own). The
`sessionLimit`'s `check` refused the sign-out.

**Why:** one copy of a session signed out more often than the limit allows,
which a replayed cookie does. A revocation that succeeded is not counted again,
but failed ones are: after an outage of the revocation endpoint, the next
sign-out with the same cookie can be refused.

**Fix:** the user is signed out all the same. The tokens of that sign-out stay
valid at the issuer until they expire or are revoked there: revoke the session
at the issuer if the cookie may have been copied.

### `The session limit could not be checked.` (`refresh-failed`)

**When:** a refresh fails with it, `transient` is `true` and the session is
kept.

**Why:** the `check` of your `sessionLimit` threw, answered nothing, or did not
answer within `issuerTimeoutMs` (10000 ms by default). `error.cause` holds what
it threw, or `The session limit did not answer within <ms> ms.`

**Fix:** repair the store `check` counts in. To let refreshes through while it
is down, catch inside `check` and return `{ allowed: true }`.

### `403` with an empty body from the sign-in start route

**When:** a route with a `limit` (`signInLimit` on `clavixRoutes`) answers an
empty `403` to the sign-in start.

**Why:** another site, a subdomain included, asked for it without navigating
there: an image, a frame or a `fetch`. It is refused before it is counted, so
that a page elsewhere cannot use up a visitor's budget.

**Fix:** link or redirect to the start route as a page (`<a href>`, a form, a
server redirect). Do not load it in a frame or fetch it from another origin.

### `sign-in limit: the client never ran it; a wrapper of callback must forward the second argument`

**When:** the first successful sign-in through a `callbackRoute` with a `limit`
throws.

**Why:** the object given to `callbackRoute` wraps `oidcClient`'s and calls
`callback(request)` alone. The limit runs from the second argument, so this
sign-in was not counted.

**Fix:** forward both:

```ts
import { callbackRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';
import { signInLimit } from '../sign-in-limit.server';

const route = callbackRoute(
	{ callback: (request, options) => oidc.callback(request, options) },
	{ limit: signInLimit },
);
export const loader = route.loader;
```

### `sign-in limit: the loader got no context`, or `this request has no alxia context`

**When:** a route with a `limit` throws
`sign-in limit: the loader got no context, so the visitor’s address is unknown. …`
or `sign-in limit: this request has no alxia context, …`.

**Why:** the limit reads the visitor's address from the loader's `context`. The
first message: the route module passed the loader the request alone. The second:
the app is not served through alxia, so the context holds no address.

**Fix:** export the loader as it is, or pass it its whole args:

```ts
// app/routes/sign-in.ts
import { signInRoute } from '@softistx/alxia-react-router/oidc';
import { oidc } from '../oidc.server';
import { signInLimit } from '../sign-in-limit.server';

const route = signInRoute(oidc, { limit: signInLimit });
export const loader = route.loader; // not ({ request }) => route.loader({ request })
```

For the second, add `alxia()` from `@softistx/alxia-react-router/vite` to
`vite.config.ts`'s plugins, or serve the build through `reactRouter()`.

### `The returned state is not the one this sign-in sent.` and the other `OidcError` messages (`/oidc`)

**When:** `oidc.callback(request)` throws an `OidcError` and nothing catches it:
the log prints `OidcError: <message>` (for example "The sign-in challenge
cookie is missing or unreadable …", "The id token nonce is not the one this
sign-in sent.", "The id token was refused: …"). `error.code` says which step
refused.

**Why, by code:**

- `missing-challenge` / `challenge-expired`: the
  `__Host-<name>_flow_<hash of the state>` cookie did not come back: the sign-in
  was started on another host or browser, more than ten minutes ago,
  `SESSION_SECRET` changed in between, or `secure: true` runs over `http://`
  (the browser drops a `Secure` cookie).
- `state-mismatch`: the callback's `state` is none of this browser's sign-ins
  under way, while it has another: a forged callback, one played again, or a
  sign-in dropped because more than three were under way. No cookie is cleared,
  so the other sign-ins still finish.
- `nonce-mismatch`: the issuer returned an id token for another sign-in.
- `acr-mismatch`: a step-up asked for `acr_values` and the id token's `acr` is missing or is not
  one of them (the user signed in below the requested level). Offer the step-up again; list the
  values the issuer really issues (Clavix: `urn:clavix:acr:mfa`, `phr`).
- `subject-mismatch`: a step-up came back for another user than the signed-in one (a second
  account in the same browser). The live session is kept.
- `invalid-id-token`: the message names `jose`'s reason. `aud` is not your
  `clientId`; `iss` differs from `issuer` (a trailing slash or `http` against
  `https` counts); `exp` or `iat` is outside `clockToleranceSeconds` (a skewed
  clock); or the algorithm is not in `algorithms`.
- `provider-error`: the issuer sent the user back with `?error=` (access
  denied, login required); the message holds its `error` and description.
- `missing-code`: the callback carries neither a code nor an error.
- `rate-limited`: the route's own `limit` refused the visit; nothing was
  cleared or spent
  ([the entry](#too-many-sign-in-attempts-from-this-address-rate-limited)). Or
  the client's `sessionLimit` refused a refresh or a revocation; the session is
  not ended by it
  ([the entry](#too-many-refreshes-of-this-session-rate-limited)).
- `refresh-failed`: the token endpoint refused the refresh token, or could not
  answer (within `issuerTimeoutMs`, 10000 ms by default, for one). A refusal (`error.transient` is `false`): `oidcUser` treats it as
  signed out once the access token has ended. An outage (`transient` is `true`:
  network, aborted call, 408, 429, 5xx, or a 404 that is not an OAuth error): the
  cookie is kept and `requireOidcUser` throws the error instead of redirecting;
  answer 503
  ([When the issuer is down](guide/oidc.md#when-the-issuer-is-down)).
  "The issuer rotated the refresh token and the new tokens could not be kept …"
  is not transient and ends the session even with a valid access token: the
  cookie's refresh token is spent. `error.cause` gives the reason: an id token
  that does not verify (check the issuer's `jwks_uri` and the `sub` it sends) or
  `token-cookie-too-large` (ask for fewer claims or a shorter access token).
- `discovery-failed` / `issuer-mismatch`: the issuer's
  `/.well-known/openid-configuration` is unreachable, or names another
  `issuer` than the one configured (`issuer-mismatch` also when the callback's
  `iss` parameter names another issuer).
  With `revokeOnLogout`, discovery can also fail at `logout`: it goes to
  `onRevokeError`, never thrown, and the user is signed out locally.
- `revoke-failed`: reported to `onRevokeError` only, never thrown: `logout`
  with `revokeOnLogout: true` could not reach the issuer's
  `revocation_endpoint`, got a non-2xx answer (`invalid_client`: the secret or
  authentication method; a 5xx: the issuer), or did not answer within
  `revokeTimeoutMs` (3000 ms by default, both calls together; with a
  `sessionLimit`, what its `check` left of it, at least half). The user is
  signed out locally all the same, but the refresh token may still be valid at
  the issuer until it expires: retry on the issuer's side, or check its
  revocation settings. Nothing is revoked, and nothing is reported, when
  discovery has no `revocation_endpoint`.
- `par-failed`: `signIn` could not push the authorization request. The message
  holds the issuer's `error` (`invalid_client`: the secret or authentication
  method; `invalid_request`: a parameter the issuer refuses, often a
  `redirectUri` not registered), or says the issuer publishes no
  `pushed_authorization_request_endpoint` (set `par: 'never'`, or fix discovery).
  An issuer that answers `invalid_request` (pushed authorization request
  required) to a plain redirect needs `par: 'auto'` (the default) or
  `'always'`.
- `token-exchange-failed` with `use_dpop_nonce` or `invalid_dpop_proof` in the
  message: with `dpop` on, the issuer refused the proof. `use_dpop_nonce` twice
  in a row means the server rotated its nonce between the two calls; try again.
  `invalid_dpop_proof` usually means a skewed clock (`iat`) or an `alg` the
  issuer does not accept (see `dpop_signing_alg_values_supported`: use
  `dpop: { alg: 'EdDSA' }` or `'ES256'`). `invalid_dpop_proof` with `dpop` off
  means the issuer requires DPoP: turn it on.
- `token-exchange-failed` with "did not issue a bearer token": the issuer
  answered `token_type: DPoP` and `dpop` is not set.
- `token-exchange-failed`: the message holds the issuer's `error`, usually
  `invalid_client` (wrong secret, or a public client that sent one) or
  `invalid_grant` (a `redirectUri` that differs from the registered one, or a
  code used twice).

**Fix:** answer it in the route, clearing the spent challenge with the error's
headers, and let the user start again:

```ts
catch (error) {
	if (error instanceof OidcError) {
		throw redirect('/sign-in?error=' + error.code, { headers: error.headers });
	}
	throw error;
}
```

`callbackRoute(oidc, { errorPath })` does this for you.

See the [OIDC guide](guide/oidc.md).

### `TypeError: callbackRoute(): errorPath must be a path of this site with no query or fragment, starting with a single "/"; got ….` (`/oidc`)

```
TypeError: callbackRoute(): errorPath must be a path of this site with no query or fragment, starting with a single "/"; got "https://evil.test".
```

**When:** the app calls `callbackRoute(oidc, { errorPath })` at startup.

**Why:** a failed callback redirects to `errorPath?sign-in-error=<code>`, so `errorPath` must be a path of this site: relative, starting with `//` or `/\`, an absolute URL, or holding a query (`?`) or fragment (`#`) is refused when the route is created, not at the first failure.

**Fix:** give the path alone; the code is added for you:

```ts
const route = callbackRoute(oidc, { errorPath: '/sign-in/failed' });
export const loader = route.loader;
```

### `TypeError: signOutRoute(): redirectTo must be a path of this site, starting with a single "/"; got ….` (`/oidc`)

```
TypeError: signOutRoute(): redirectTo must be a path of this site, starting with a single "/"; got "//evil.test".
```

**When:** the app calls `signOutRoute(oidc, { redirectTo })` at startup.

**Why:** after a local sign-out the route redirects to `redirectTo`, so it must be a path of this site: relative, an absolute URL, or starting with `//` or `/\` (which a redirect reads as another site) is refused. A query (`/?signed-out=1`) and a fragment (`/bye#done`) are allowed here.

**Fix:** pass a path of this site:

```ts
const route = signOutRoute(oidc, { redirectTo: '/?signed-out=1' });
export const action = route.action;
export const loader = route.loader;
```

### `TypeError: oidcClient(): refreshFlightMs must be a finite number of milliseconds, from 0 to 2147483647.` (`/oidc`)

```
TypeError: oidcClient(): refreshFlightMs must be a finite number of milliseconds, from 0 to 2147483647.
```

**When:** the app calls `oidcClient({ refreshFlightMs })` at startup.

**Why:** `refreshFlightMs` is how long parallel refreshes share one flight. A negative number, `NaN`, `Infinity` or a value past 2147483647 (the longest a timer can wait; 2147483647 itself is allowed) is refused when the client is made. `0` is allowed: the flight is forgotten at once.

**Fix:** leave it out (10 s), or give a number of milliseconds well under the access token's lifetime:

```ts
oidcClient({ ...options, refreshFlightMs: 5_000 });
```

### `TypeError: oidcClient(): issuerTimeoutMs must be a number of milliseconds, above 0 and up to 2147483647.` (`/oidc`)

**When:** `oidcClient` or `clavixRoutes` is made with an `issuerTimeoutMs` of 0,
a negative number, `NaN`, `Infinity` or one a timer cannot hold.

**Fix:** pass milliseconds, or leave it out for 10000.

```ts
oidcClient({ ...options, issuerTimeoutMs: 15_000 });
```

### `TypeError: oidc.refresh(): the user was not returned by this client.` (`/oidc`)

```
TypeError: oidc.refresh(): the user was not returned by this client.
```

**When:** the app calls `oidc.refresh(user)` or `dpopFetch(oidc, user)` with a user that `oidc` did not return.

**Why:** the client refreshes from the tokens it holds for each user it returned (`oidcUser`, `requireOidcUser`, a previous `refresh`), not from the fields of the object. A spread copy (`{ ...user }`), a hand-made double or a user of another `oidcClient` has none, so it is refused rather than refreshed from a guess.

**Fix:** pass the user as `oidcUser` or `requireOidcUser` returned it, or the one `refresh` or `onUser` gave back:

```ts
const user = await oidc.requireOidcUser(request);
const fresh = await oidc.refresh(user, { force: true });
```

See the [OIDC guide](guide/oidc.md).

### `The OIDC environment is not usable:` (`/oidc`)

**When:** the server starts and `await oidcFromEnv()` throws an `OidcEnvError`
whose message lists the problems, one per line. `error.problems` holds them.

**Why, by line:**

- `OIDC_ISSUER is not an absolute URL.` or `OIDC_ISSUER must be an https: URL.`
  (also `OIDC_REDIRECT_URI` and `OIDC_POST_LOGOUT_REDIRECT_URI`): the value has
  no scheme and host, or it is `http:` and not on loopback (`localhost`,
  `127.0.0.1`, `[::1]`); an address is `https:`, or `http:` on loopback.
- `OIDC_ISSUER is not set.` (or `OIDC_CLIENT_ID`, `OIDC_REDIRECT_URI`) and
  `OIDC_SESSION_SECRET_FILE (or OIDC_SESSION_SECRET) is not set.`: a required
  variable is missing.
- `Set OIDC_CLIENT_SECRET or OIDC_CLIENT_SECRET_FILE, not both.`: a secret is
  given directly and through a file.
- `OIDC_SESSION_SECRET_FILE names a file that cannot be read: check the path and its permissions.`: the path,
  the mount, or the permissions. Without Bun the default reader is missing: pass
  `readFile` and `statFile`.
- `OIDC_SESSION_SECRET_FILE names a file readable by group or others (mode …)`:
  `chmod 600` the file.
- `OIDC_SESSION_SECRET_FILE names a file with whitespace inside: it must hold one value.`:
  a secret is one token; a space or a line break inside the file refuses it (a
  trailing newline is trimmed). The message never prints the path.
- `OIDC_SESSION_SECRET_FILE names an empty file.`: the secret file has only
  whitespace.
- `The session secret must be 32 characters or more (OIDC_SESSION_SECRET_FILE).`:
  the variable it came from is named.

**Fix:** set what the list names; the error holds every problem at once. A
prefix other than `OIDC` is passed as `oidcFromEnv({ prefix })`. `secure` is not
a variable: pass `secure: !import.meta.env.DEV` to `oidcClient`.

See the [OIDC guide](guide/oidc.md).

### `Invalid Android package name "…"` (`/twa`)

**When:** `assetLinks(config)` or `assetLinksDocument(config)` is called, at startup, with a `packageName` that is not an Android application id. The generator and the `twa` command refuse the same value.

**Why:** the id is dot-separated segments, each starting with a letter (`com.example.app`). A single word, a dash or a leading digit is refused, so a typo fails the deploy and not the app's verification.

**Fix:** use the application id of the Android app, the same one in `twa.config.json` and in `assetLinks`.

```ts no-check
assetLinks({ packageName: 'com.example.app', fingerprints })
```

### `Invalid SHA-256 fingerprint "…"` (`/twa`)

**When:** `assetLinks(config)` or `assetLinksDocument(config)` is called with a fingerprint that is not 32 colon-separated uppercase hex bytes.

**Why:** lowercase hex, missing colons, a wrong length, or a `SHA256:` prefix copied with the value. Android compares the string exactly.

**Fix:** copy the value after `SHA256:` from `keytool -list -v -keystore <file>` or from the Play Console, then uppercase it. `bunx alxia-react-router twa` prints it in the right form.

```ts no-check
fingerprints: ['14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5']
```

### `assetLinks needs at least one SHA-256 certificate fingerprint.` (`/twa`)

**When:** `assetLinks(config)` is called with an empty `fingerprints` list, often because the environment variable that feeds it is unset or empty.

**Why:** a statement with no certificate verifies no app.

**Fix:** pass the upload key's fingerprint, and the Play App Signing one once the app is on Google Play. To serve nothing in an environment with no Android app, pass `undefined` instead of a config: the path then answers 404.

### The URL bar shows in the TWA (`/twa`)

**When:** the app opens full screen but a browser address bar sits on top of it, or it opens in a Custom Tab.

**Why:** Android did not verify the Digital Asset Links statement, so it treats the site as a plain web page. The statement at `https://<host>/.well-known/assetlinks.json` and the app disagree:

- the `package_name` is not the app's application id;
- the fingerprint is not the one of the key that signed the installed app. An app installed from Google Play is signed by the **Play App Signing key**, not by your upload key, so the upload key's fingerprint alone is not enough;
- the file is not served as JSON over HTTPS with a 200 and no redirect, or an old copy is cached (`assetLinks` caches it for an hour);
- the host of the app is not the host serving the file.

**Fix:** open the file in a browser and read it. Compare `package_name` with the app's id. Add the Play Console's App signing key certificate fingerprint (Setup, App signing) beside the upload key's, redeploy, then uninstall and reinstall the app (Android verifies at install). See [Trusted Web Activity](guide/twa.md#add-the-play-app-signing-fingerprint).

### `alxia-react-router twa: The config file … does not exist.`

**When:** `bunx alxia-react-router twa` runs where `twa.config.json` is missing, or `--config` names a file that is not there. The same message form covers `The web manifest … does not exist.` and a file that `is not valid JSON.`

**Why:** the command reads the config from the app's root, and the web manifest file the config's `manifest` names.

**Fix:** run it from the app's root, create the config (see [the config](guide/twa.md#the-config-file)), and write the web manifest to the path `manifest` names.

### `alxia-react-router twa: twa.config.json: "…" must be …`

**When:** a field of the config is missing or has the wrong type: `"host" must be a non-empty string.`, `"appVersionCode" must be an integer of at least 1.`, `"keystore" must be an object.`

**Why:** the command checks the whole config before it touches a file or starts a process.

**Fix:** set the field named in the message. Every key is listed in [the config](guide/twa.md#the-config-file).

### `alxia-react-router twa: The keystore … has mode …: it must be owner only`

**When:** the keystore, or the keystore or key password file, can be read by someone other than its owner. The same refusal applies when a file `does not exist.`, `is not a regular file.` or, for a password file, `is empty.`

**Why:** these files hold the signing key. The command refuses a file others can read, and runs nothing, rather than use it.

**Fix:** restrict the file (0600 or 0400), then run the command again.

```bash
chmod 600 .secrets/upload.keystore .secrets/store.pass .secrets/key.pass
```

### `alxia-react-router twa: The web manifest has no 512x512 icon for the "any" purpose: …`

**When:** the web manifest has no icon of `512x512` whose purpose is `any` (an icon with no `purpose` counts).

**Why:** Bubblewrap needs a 512 pixel icon for the launcher. A maskable-only 512 icon does not count as the `any` one.

**Fix:** add `{ "src": "/pwa-512x512.png", "sizes": "512x512", "type": "image/png" }` to the manifest's icons. `MINIMAL_2023_ICONS` has it. The generator's other refusals read the same way and name the value: `Invalid host "…"` (no scheme, no path), `Invalid appVersionCode …` (an integer of at least 1), `Too many shortcuts (…)` (at most four), and a shortcut `shortName` over 12 characters.

### `alxia-react-router twa: Bubblewrap update failed (exit …)`

**When:** the first step, which generates the Android project from `twa-manifest.json`, exits with an error. The message ends `Bubblewrap build failed (exit …)` when the second one does.

**Why:** the reason is in Bubblewrap's own output, printed above the message. The usual ones: the site is not deployed, so the icon at `iconUrl` cannot be downloaded (Bubblewrap fetches it); the JDK or the Android SDK is not installed yet and a prompt was declined; a wrong key alias or password at the build step.

**Fix:** deploy the site first, then run the command again from an interactive terminal: on its first run Bubblewrap offers to download the JDK and the SDK. A wrong password means the files hold different passwords than the keystore's.

### `alxia-react-router twa: Could not start …`

**When:** the command cannot start `keytool` (checked first, before Bubblewrap runs, with `keytool -help` which must exit 0; a macOS stub without Java fails with `no working JDK`) or `bunx`.

**Why:** the program is not on the PATH. `keytool` ships with a JDK. The command already uses the JDK Bubblewrap downloaded when `~/.bubblewrap/config.json` has a non-empty `jdkPath` whose `Contents/Home/bin/keytool` (macOS) or `bin/keytool` exists; otherwise it looks on the PATH.

**Fix:** install a JDK, run Bubblewrap once so it downloads its own, or set `keytool` in `twa.config.json` to the full path (a leading `~` works), e.g. `~/.bubblewrap/jdk/jdk-17.0.x/Contents/Home/bin/keytool` on macOS.

### `alxia-react-router twa: keytool could not read the key "…"`

**When:** the build succeeded, but `keytool -list` failed. The sibling message `keytool printed no SHA-256 fingerprint for the key.` means it ran and printed none.

**Why:** the alias is not in the keystore, or the keystore password file does not hold its password.

**Fix:** check the alias with `keytool -list -keystore <file>` (the password is asked), and the content of the password file. The alias is case-insensitive in keytool but must exist.

## Types

### `Property 'alxia' does not exist on type 'Readonly<RouterContextProvider>'`

```text
app/routes/home.tsx: error TS2339: Property 'alxia' does not exist on type 'Readonly<RouterContextProvider>'.
```

**When:** a loader or an action typed with the generated `Route.LoaderArgs`
or `Route.ActionArgs` reads `context.alxia`. At runtime it is there; only
`tsc` refuses it.

**Why:** this package augments `RouterContextProvider` as `react-router`
exports it, whose types are `dist/production`'s. The generated `+types`
files read their argument types from `react-router/internal`, whose types,
in react-router 8.4 and 8.5, point at `dist/development`: a second declaration of
the class, which no exported path reaches, so no augmentation can add
`alxia` to it.

**Fix:** wrap the loader in `withAlxia`, which hands it `alxia` typed the
same way, and keeps the generated `loaderData`:

```ts
import { type AlxiaArgs, withAlxia } from '@softistx/alxia-react-router';
import type { Route } from './+types/home';

export const loader = withAlxia(({ alxia }: Route.LoaderArgs & AlxiaArgs) => {
	return { name: alxia.user?.name ?? null };
});
```

Or read `alxiaOf(context)` inside the plain function.

Or type the arguments with `LoaderFunctionArgs` from `react-router`, which
sees `context.alxia`, at the cost of the generated `params`. Typing it under
`Route.LoaderArgs` waits on react-router pointing both entries at the same
declarations.

### `Property '…' does not exist on type 'BaseContext & …'`

```text
error TS2339: Property 'tenant' does not exist on type 'BaseContext & Empty & { requestId: string; log: RequestLog; } & { user: { name: string; } | null; }'.
```

**When:** a loader reads, through `alxiaOf`, or `getLoadContext`
destructures, something no middleware of the server derives. With the type
`'BaseContext & Empty'` alone, `alxiaOf(context)` has no server to read:
`app/server.ts` has no `Register` declaration, or there is no
`app/server.ts`, and `@softistx/alxia`'s `Register` names no base either.
With core's `Register` alone, `alxiaOf` reads that base: a key
`configure` adds after it is missing.

**Why:** the type is the app's context at the point of the catch-all, as
for any route: "order is meaning".

**Fix:** derive it in `configure`, and register the server once:

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';

const server = createServer({
	configure: (app) =>
		app.derive(({ request }) => ({ tenant: request.headers.get('x-tenant') ?? 'default' })),
});
export default server;

declare module '@softistx/alxia-react-router' {
	interface Register {
		server: typeof server;
	}
}
```

### `Type '…' does not satisfy the constraint 'AnyAlxia | ReactRouterServer<AnyAlxia>'`

```text
error TS2344: Type '{ user: string; }' does not satisfy the constraint 'AnyAlxia | ReactRouterServer<AnyAlxia>'.
```

**When:** `alxiaOf<T>()` is given a type that is neither a server nor an
alxia app, such as the context's own shape.

**Why:** the type argument is what the context is read from, as
`ContextOf<App>` reads an app.

**Fix:** pass the server's type, or register it and pass nothing:

```ts
// app/server.ts
export type Server = typeof server;

// app/routes/home.tsx
import type { Server } from '../server';
const { user } = alxiaOf<Server>(context);
```

### `Type '(app: …) => void' is not assignable to type '(app: …) => AnyAlxia'`

```text
error TS2322: Type '(app: FreshApp) => void' is not assignable to type '(app: FreshApp) => AnyAlxia'.
  Type 'void' is not assignable to type 'AnyAlxia'.
```

**When:** `configure` or `beforeAll` has a body that declares on `app` and
returns nothing.

**Why:** each returns the app it built: that return is how its types reach
the loaders and `getLoadContext`.

**Fix:** return the chain:

```ts
createServer({
	configure: (app) => app.get('/api/health', ({ reply }) => reply.ok({ ok: true })),
});
```

### `Property '…' does not exist on type 'BaseContext & { readonly 'Register.server must be typeof server, the default export of createServer()': never; }'`

```text
error TS2339: Property 'user' does not exist on type 'BaseContext & { readonly 'Register.server must be typeof server, the default export of createServer()': never; }'.
```

**When:** every `alxiaOf(context)` read fails with it: `Register`'s
`server` names something that is neither a server nor an alxia app, most
often the module rather than its default export,
`server: typeof import('./server')`.

**Why:** a wrong registration types the context as one marker key, so
that each read is a compile error rather than `never`, which would let
anything through.

**Fix:** name the default export's type:

```ts
// app/server.ts
const server = createServer({ configure: (app) => app });
export default server;

declare module '@softistx/alxia-react-router' {
	interface Register {
		server: typeof server;
	}
}
```

### `Subsequent property declarations must have the same type. Property 'server' must be of type …`

```text
error TS2717: Subsequent property declarations must have the same type.  Property 'server' must be of type 'ReactRouterServer<…>', but here has type 'ReactRouterServer<…>'.
```

**When:** two files of one TypeScript program declare `Register`'s
`server`: two React Router apps under one tsconfig, or a copy of the
declaration left in a second file.

**Why:** a program has one `Register`, and it names one server: the one
whose catch-all every loader of the build runs behind.

**Fix:** keep one declaration per app, beside its server. Give each app of
a monorepo its own tsconfig, or drop `Register` and pass the type
argument, `alxiaOf<Server>(context)`.

### `Type '{ …; nonce: string | undefined; }' is not assignable to type 'ServerRouterProps' with 'exactOptionalPropertyTypes: true'`

**When:** `entry.server.tsx` passes `nonceOf(loadContext)` to
`<ServerRouter nonce>` under `exactOptionalPropertyTypes`.

```text
error TS2375: Type '{ context: EntryContext; url: string; nonce: string | undefined; }' is not assignable to type 'ServerRouterProps' with 'exactOptionalPropertyTypes: true'. Consider adding 'undefined' to the types of the target's properties.
```

**Why:** `nonceOf` returns `undefined` when no middleware set a nonce, and
`ServerRouterProps.nonce` is optional without `undefined`. React's
`nonce` option takes `undefined`, so only the prop complains.

**Fix:** use `@softistx/alxia-react-router/entry`, whose `handleRequest` does it
([guide](guide/document.md#the-entry)), or spread the prop in only when
there is a nonce, in an entry of your own:

```tsx
const nonce = nonceOf(loadContext);
<ServerRouter
	context={routerContext}
	url={request.url}
	{...(nonce === undefined ? {} : { nonce })}
/>
```

## Traps

### `bun build/server/index.js` exits at once, printing nothing

**Why:** the build was made without the plugin, so `build/server/index.js`
is React Router's plain server build: a module of exports, which listens
on nothing. Or it was imported, not run: the server listens only when it
is the process's entry point.

**Fix:** add `alxia()` to `vite.config.ts` and build again; the start line
`alxia listening on <url>` then comes up. Run the file itself,
`bun build/server/index.js`, not through another module's `import`.

### A script of the page has no nonce

The policy names `'nonce-…'`, and the browser refuses some or all of the
page's scripts: `Refused to execute inline script because it violates the
following Content Security Policy directive: "script-src 'self'
'nonce-…'"`. The page renders, then never hydrates.

**Why:** one of these:

- the app has no `entry.server.tsx`, so React Router's default renders
  with no nonce;
- the entry does not pass it to both `<ServerRouter nonce>` and the
  renderer's `nonce` option: the first covers React Router's scripts, the
  second React's own streaming ones;
- a `<script>` of the app's own, in `root.tsx` say, has no `nonce`
  attribute.

**Fix:** reveal the entry and pass `nonceOf(loadContext)` to both
([guide](guide/csp-nonce.md#a-csp-nonce)). A script of your own reads the nonce
through a loader, where `nonceOf(context)` works as well:

```tsx
// app/root.tsx
import { nonceOf } from '@softistx/alxia-react-router';
import type { Route } from './+types/root';

export function loader({ context }: Route.LoaderArgs) {
	return { nonce: nonceOf(context) };
}

// in Layout: <script nonce={useRouteLoaderData('root')?.nonce}>…</script>
```

Check what was sent with
`curl -s -A 'Mozilla/5.0 Chrome/130' http://localhost:5173/ | grep -o '<script[^>]*>'`:
every tag should hold `nonce="…"`, the value of the response's
`Content-Security-Policy`.

### A loader reads `null` from the app's own key

The same cause as [`Error: No value found for context`](#error-no-value-found-for-context),
with a key that has a default: `createContext<User | null>(null)`. The
loader silently reads the default. Serve the app with the plugin, or read
the context through `alxiaOf`.

### A page answers alxia's JSON 404 or 405 instead of rendering

`{"error":"not_found"}` or `{"error":"method_not_allowed"}` where a page
was expected.

**Why:** an alxia route's path covers the page's, and the core ranks it
first wherever it was declared: segment by segment, a literal beats a
parameter, which beats the catch-all's `/*`. Then the path is chosen
before the method. So:

- `GET /:slug` takes `/about`, and every other one-segment page;
- `POST /account` alone makes `GET /account` a 405, not the page;
- a folder of `public/`, `public/blog/`, becomes `static('/blog', …)`, and
  `/blog/first-post` is its 404.

**Fix:** keep alxia's routes under a prefix the pages do not use, and
`public/`'s folders apart from the page paths:

```ts
createServer({
	configure: (app) =>
		app.get('/api/posts/:slug', ({ params, reply }) => reply.ok({ slug: params.slug })),
});
```

### A streamed page arrives in one piece

The shell and its `<Suspense>` fallback should come first, and the
deferred value later. If the whole page comes at once:

- **The client is a bot to `isbot`.** React Router's entry waits for
  `allReady` before it answers a bot, and `isbot('Bun/1.4.2')` is `true`:
  Bun's `fetch`, `curl` and most test clients get the finished page. Send a
  browser's user agent:

  ```ts
  const BROWSER = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
  await fetch(url, { headers: { 'user-agent': BROWSER } });
  ```

- **A compressor holds the stream.** One that does not flush after each
  chunk sends the page when it ends. `@softistx/alxia-compress` flushes a body with
  no `Content-Length` as it comes, so the cause is elsewhere: a proxy or a
  CDN in front of the server that buffers to compress. Compare with
  `accept-encoding: identity`, then without the proxy.

### The logger times a streamed page at a few milliseconds

`@softistx/alxia-logger` writes its entry when the response's headers leave, so a
page that streams for 800 ms is logged at its first byte. The duration is
the server's time to first byte, not the page's.

### A page, or a missing path, answers 401 behind a guard

A guard given to `use` in `configure` or `beforeAll` runs on every request
it is in front of, a request no route matches included, and answers before
the 404. An anonymous request to `/nope` gets the 401, not the 404, and so
does the login page the guard sits in front of. Scope the guard to what it
guards, with a path. A path-scoped `use` takes a middleware that adds nothing
to the context, so `bearer`, which adds `user`, does not compile there: write
the guard as a middleware that only refuses. The pages are a catch-all outside
any `group`, so a `group` would not reach them.

```ts
import { defineMiddleware } from '@softistx/alxia';

const account = defineMiddleware(async ({ request, reply }, next) => {
	const token = request.headers.get('authorization')?.slice('Bearer '.length) ?? '';
	return (await jwt.verify(token)).ok ? next() : reply(401, { error: 'unauthorized' as const });
});

createServer({
	configure: (app) => app.use('/account', account), // the pages under /account only
});
```

### The logger, CORS or secure headers miss the client's files

**When:** `pageHeaders` or `secureHeaders` is in `configure`, and a file under
`build/client` (`/assets/*`, `public/`) answers with no `x-content-type-options`,
`cross-origin-resource-policy` or `strict-transport-security`; the pages have
them.

**Why:** a middleware in `configure` runs for the routes declared after it.
The client's files are declared before `configure`, after `beforeAll`.

**Fix:** keep `pageHeaders` in `configure` for the pages, and add
`secureHeaders` in `beforeAll` for the files, without a policy and without
cache headers, so their `Cache-Control` stays as served
([the recipe](guide/csp-nonce.md#1-the-headers-in-appserverts)):

```ts
createServer({
	beforeAll: (app) =>
		app.use(logger()).use(secureHeaders({ contentSecurityPolicy: false })),
	configure: (app) => app.use(pageHeaders({ https: true })),
});
```

Do not set `cacheControl` on the `beforeAll` one: `no-store` would reach
`/assets` and end their caching.

### A `page()` is not served under `react-router dev`

The app declares a `page()`, or reads `ctx.server.url`, `requestIP` or
`timeout`, or `ctx.ip`, under `react-router dev` or `vite preview`; the same
code works from `bun build/server/index.js`.

**Why:** under `@softistx/alxia-react-router/vite`, Vite owns the dev server, and
the preview server under `vite preview`: a `node:http` server, not a
`Bun.Server`. An HTTP request reaches the app through
`app.fetch(request, side)`, where `side` is the loopback `Bun.serve` the
plugin relays the app's sockets to. So `ctx.server` is that side server: its
`publish` reaches the app's sockets, but its `url` is the loopback port's,
and its `requestIP` and `timeout` know nothing of a request Vite took, so
the default `ctx.ip` is `undefined`. A `page()` (Bun's HTML bundle) is not
served: Vite answers the HTML
([The server](guide/typing-the-loaders.md#the-server-server)).

**Fix:** read `ctx.server` as optional, which also covers `app.request` in
a test, and take nothing from its `url` or `requestIP` in dev:

```ts
// app/server.ts
import { createServer } from '@softistx/alxia-react-router';

export default createServer({
	configure: (app) =>
		app.get('/api/uptime', ({ server, reply }) =>
			reply.ok({ pending: server?.pendingRequests ?? null }),
		),
});
```

Let Vite and React Router serve the HTML in dev; a `page()` is for an app
without React Router.

### A `publish` under `react-router dev` misses the sockets opened before an edit

Two clients in one room; after an edit to `app/server.ts`, a message one
sends no longer reaches the other.

**Why:** an edit to the server makes a new app, and the plugin starts a
new `Bun.serve` for it on the next upgrade or request, so that new connections use
the new handlers. A socket opened before the edit stays on the previous
server, with the handlers it opened with, and a topic is one server's.

**Fix:** reconnect the clients after an edit: reload their pages. From
the build there is one server, and every socket shares its topics.

### The build has a package's Node variant, not its `bun` one

A dependency ships a `bun` variant, and the server runs its other one.

**Why:** the plugin adds the `bun` condition, and the package's `exports`
decides which of its conditions comes first: read top to bottom, the
first one the build has wins. A package listing `node` or `import` before
`bun` gives that variant, under the plugin as under Bun itself.

**Fix:** none in the config can reorder a package's `exports`; that is
the package's to change. To check which file a condition picks, ask Bun:

```sh
bun -e "console.log(import.meta.resolve('some-package'))"
```

### `request.url` in a loader is `http://` and the internal host behind a proxy

**Why:** a proxy that terminates TLS asks the app over plain HTTP, on an
address of its own, and React Router reads the request as it reached the
app unless the server trusts the proxy. Without `proxy`, or from a
connection `trusted` does not name, the forwarded headers are ignored.

**Fix:** give `createServer` (or `alxia()`, for a server of your own) the
proxies, and have the proxy set `X-Forwarded-Proto` and `X-Forwarded-Host`:

```ts
// app/server.ts
import { trustProxy } from '@softistx/alxia';
import { createServer } from '@softistx/alxia-react-router';

export default createServer({ proxy: trustProxy({ trusted: ['10.0.0.0/8'] }) });
```

React Router then gets its request at `originalUrl(ctx)`
([Behind a proxy](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/serving.md#behind-a-proxy-proxy)).

Wanting only the client address (rate limits, audit), not the forwarded
scheme and host? A client-written `X-Forwarded-Host` then reaches
`request.url` whenever the edge proxy passes it through. Give `ip` instead,
which leaves the URL alone (not together with `proxy`: `createServer` throws
`createServer(): give ip or proxy, not both`):

```ts
import { forwardedIp } from '@softistx/alxia';
import { createServer } from '@softistx/alxia-react-router';

export default createServer({ ip: forwardedIp({ trusted: 2 }) });
```

### An unhashed file under `public/assets/` is cached for a year

A file you put in `public/assets/` (a sprite, an icon) changes on a deploy,
and visitors keep the old one.

**Why:** Vite copies `public/` into `build/client/`, and the client's files
under `build/client/assets/` are served `public, max-age=31536000,
immutable`, hashed or not. The worker's `cachingFor` agrees by default:
everything under `/assets/` is `immutable`, cache-first.

**Fix:** keep unhashed files out of `assets/`: `public/icons/` is served for
an hour and is `static` for the worker. If they must stay there, give
`cachingFor` an `immutable` option that leaves their folder out, so the worker
revalidates them ([the option](guide/pwa.md#what-the-worker-caches)),
and expect the HTTP cache to hold them for a year until the file's name
changes.

### A cache the contract did not make is swept

Signing out, or a new worker activating, deletes a cache the app made itself.

**Why:** a contract owns every cache named exactly
`<prefix>-<kind>-<version>`, kind being lowercase letters and digits and
version having no `-`. That includes a kind the app retired (`my-app-pages-v0` is swept once
it is not current). It is also why `app` and `app-admin` can share an origin:
`app-admin-assets-v1` has one segment too many to be `app`'s. Contracts never
take each other's caches; only a cache made by other code, such as
`my-app-runtime-v1`, matches the shape and is swept.

**Fix:** name your own caches outside the shape. A name is outside it when it
has more than `<kind>-<version>` after `<prefix>-`, with the prefix `my-app`:
`my-app-runtime-v1-x`. A kind with an uppercase letter, `_` or `.`
(`my-app-Runtime-v1`, `my-app-run_time-v1`), or a different prefix, is outside
too.

### The update notice never shows

A new version is deployed and the page offers no "Reload".

**Why:** the notice is offered only when a worker finished installing while
an older one controls the page. A first install controls nothing, so it
offers nothing; the next visit, with the first worker in control, does. And
nothing is registered at all where the app does not call
`registerServiceWorker` (for example while `useServiceWorker({ enabled })`
is given `false`, as `import.meta.env.PROD` is under `react-router dev`). A
tab that chose "Later" stays quiet for that version until a newer one is
offered or the page is resumed 30 minutes or more later.

**Fix:** build, serve and load the page twice, then deploy a change and load
it again. In the console, `navigator.serviceWorker.controller` must not be
`null` and `(await navigator.serviceWorker.getRegistration()).waiting` must
hold the new worker.

### The worker registers under `react-router dev`

The dev server serves stale code after an edit, or a page keeps an old
version of itself, and `navigator.serviceWorker.controller` is not `null`.

**Why:** `useServiceWorker` registers whenever `enabled` is `true`, and the
package does not know the mode: it never reads `import.meta.env`. A worker
under a dev server caches the code you are editing.

**Fix:** pass the mode from the app, `useServiceWorker({ enabled:
import.meta.env.PROD })` ([the hook](guide/pwa.md#in-react)). Then unregister
the worker the dev server already took (DevTools, Application, Service
Workers, Unregister) and clear its site data.

### The service worker is not built

`react-router build` ends and there is no `build/client/service-worker.js`.

**Why:** `alxia()` builds no worker when the file is not at
`app/service-worker.ts` (the `appDirectory` of `react-router.config.ts` may
hold another) and no `worker` option names it, when `worker: false` is set,
or when the version of `@softistx/alxia-react-router` is older than 0.10.

**Fix:** put the file at `app/service-worker.ts`, or name it with
`alxia({ worker: 'app/pwa/worker.ts' })`, and update the package.

### Offline, a client navigation to a route never visited shows the offline page

The page opens offline, but a link to a route the user never opened leads to
`/offline.html`.

**Why:** React Router asks `/__manifest` for the routes a link needs, and the
worker never caches that request.

**Fix:** set `routeDiscovery: { mode: 'initial' }` in `react-router.config.ts`,
so the client has every route from its first load.

The same page also shows when `precacheRoutes` leaves the route out of the
precache (the default `'shell'`, `'root'`, a filter) and the route was never
visited online: set `precacheRoutes` to include it (`'all'` is a heavy
precache), or visit it once online.

### An update waits an hour

A new worker is deployed and tabs still run the old one for up to an hour.

**Why:** the worker's script was served with the client's hour of
`Cache-Control`, so the browser's update check found the cached script.
Either `noCache` is not declared, or it is declared in `configure`, which
runs after the client's files: they answer first and the middleware never
sees the request.

**Fix:** declare it in `beforeAll`
([serving the worker's script](guide/pwa.md#serving-the-workers-script)), and
check with `curl -I https://your.app/service-worker.js` that `cache-control` is
`no-cache`.

### The worker cannot fetch another origin

The console reports `Refused to connect to 'https://api.example.com/…' because it violates the following Content Security Policy directive: "connect-src 'self'"` from the worker.

**Why:** `noCache` gives the worker's script `WORKER_POLICY`,
`default-src 'none'; connect-src 'self'`: the worker fetches this site only.

**Fix:** if the worker really must reach another origin, serve the script
with a wider policy through `revalidated(response, policy)` in a middleware of
your own ([serving the worker's script](guide/pwa.md#serving-the-workers-script)),
rather than loosening the pages' policy.

### The manifest is in the wrong language

The installed app's name and description are in the default language,
whatever the user chose.

**Why:** the browser fetches the manifest without cookies, so the `language`
cookie never reaches the server. Only the link's query does.

**Fix:** link `manifestHref(language)` (`/manifest.webmanifest?lang=fr`), and
read it with `manifestLanguage(url, supported, fallback)`; the fallback is a
supported language the app resolves from the request's `Accept-Language`, not
from the cookie ([the manifest route](guide/pwa.md#the-web-app-manifest-and-why-the-language-travels-in-lang)).

### A form's own check shows the code (`todos.errors.…`) instead of words

A refinement with `params: { code: 'todos.errors.title-taken' }` shows the
code itself, or the form library's generic text, where the API's words should
be.

**Why:** `apiCodeResolver` returns the code unchanged when its `messages`
store has no text for it in the page's language, and the form library then
words the issue itself. In the browser the store holds only what the root's
data brought: the code is not in that list (the app's `clientCodes`), or
`ApiMessagesProvider` is not around the routes, or it was given another store
than the resolver's.

**Fix:** add the code to the few the root sends, and wrap the routes with the
provider on the same instance the resolver reads:

```tsx
<ApiMessagesProvider messages={apiMessages} value={loaderData.apiMessages}>
	<Outlet />
</ApiMessagesProvider>
```

Check it with `apiMessages.messageOf('fr', code)` in the browser's console
or a spec ([the catalogue store](guide/errors.md#the-catalogue-store)).

### A message shows its `{braces}`

A refusal reads `{count, plural, one {One item} other {# items}} outside {name}.`
or `Hello {name}`, braces and all.

**Why:** the `format` given to `createApiMessages` is not an ICU formatter
(an identity function, a plain `replace`), or a value the message names is
missing and the formatter handed back the raw message. `apiMessage` returns
`undefined` for a message the formatter reported to `onError`, but a
formatter that never calls it returns the text as it found it.

**Fix:** pass the app's ICU formatter, such as `@nxgt/material`'s
`formatMessage`, and make it call `onError` for a message it cannot format:

```ts
const apiMessages = createApiMessages<'en' | 'fr'>({ format: formatMessage });
```

A value is missing when the API's `extensions.params` lacks an argument the
message names; the same call in a spec shows which.

### A refusal shows the API's raw message

A page shows `Variable "$email" got invalid value …` or another message the
API worded for developers, instead of the app's words.

**Why:** the error has no API code (a raw `BAD_USER_INPUT`, from a check that
failed before the API's validation layer), or a code that `isApiCode`
rejects. Without `refused`, `createApiErrors` says the API's own message for
such an error.

Versions before the camelCase patch also rejected a camelCase module
(`userProfiles.errors.slug-taken`): upgrade, or pass `isApiCode`.

**Fix:** pass `refused`, the app's generic refusal; it replaces the raw
message for every error that is not an API code
([wording a refusal](guide/errors.md#wording-a-refusal)):

```ts
export const apiErrors = createApiErrors<'en' | 'fr'>({
	messages: apiMessages,
	unavailable: (language) => translate('app.error.unavailable', language),
	refused: (language) => translate('app.error.refused', language),
});
```

### `apiRefusal` returns undefined

`apiErrors.apiRefusal(error, language)` gives `undefined` for a call that
failed, and the action returns nothing useful.

**Why:** the error is neither an API error (`isApiErrorLike`) nor a 503
`Response`: a network failure, a `TypeError` of the app's own code, a 404.
`apiRefusal` words only what the API refused or could not be reached for.

**Fix:** rethrow what it does not word, so the route's error boundary shows
it:

```ts
const refusal = apiErrors.apiRefusal(error, 'en');
if (!refusal) throw error;
```

### The error page shows no request id

The root's `ErrorBoundary` calls `errorRequestId(error)` and gets `undefined`,
though the API logged the request.

**Why:** `routeError` carries the `requestId` the error already has; it never
reads it from the network. An `ApiError` has none unless the code that called
the API set it, and a thrown `Response` is turned into a route error only when
it has the `x-request-id` header. A loader that returns `routeError(error)`
instead of throwing it never reaches the boundary at all.

**Fix:** keep the id on the error where the API is called, and `throw` what
`routeError` gives back
([loaders and the error page](guide/errors.md#loaders-and-the-error-page)):

```ts
import { requestIdOf, routeError } from '@softistx/alxia-react-router/errors';

// Your own call to the API, declared here as a stub.
declare function call(): Promise<Response>;

export async function loader() {
	const response = await call();
	if (!response.ok) {
		// A Response of 401, 403, 404 or 503 with the header is a route error.
		throw routeError(response);
	}
	return { requestId: requestIdOf(response) };
}
```

### An action shows the error page

An action that calls `fetcherResult`, `fetcherRefusal`, `formRefusal` or `submitForm` ends on
the route's error page instead of answering `{ ok: false }` or the form's
errors.

**Why:** by design, these helpers answer only what the page can word. They
throw `routeError(error)` for a 401 (the session code redirects to the sign-in
first), for a failure that is not an API refusal (a network error, a bug of the
app's own code), and, for `submitForm` only (not `formRefusal`, which answers a 404 as the
form's message), for a 404 that names none of the
form's fields: the record itself is gone, and no field message could say so.

**Fix:** none is needed for a 401 or a real failure: the error page is the
right answer. For a 404 that is about a field, name it in `fieldOf`
(`(path) => (path === 'todo.id' ? 'id' : undefined)`) so it sits under that
field. For a refusal you would rather word yourself, build on `apiRefusal`,
which returns `undefined` instead of throwing:

```ts
const refusal = apiErrors.apiRefusal(error, 'en');
if (!refusal) throw error;
return Response.json(
	{ ok: false, error: refusal.message },
	{ status: refusal.status },
);
```

### Behind a TLS proxy every action answers 403

Every action that reads JSON answers 403 `Cross-site request refused`
in production, yet works under `react-router dev` and in the specs.

**Why:** `jsonActions()` (and `requireSameSite(request)` without `origin`) compares the browser's `Origin` (`https://app.example.com`)
with the origin of `request.url`. Behind a proxy that terminates TLS the
app is asked over plain HTTP on an internal host (`http://10.0.0.5:3000`),
so no post matches. See also
[`request.url` in a loader is `http://`](#requesturl-in-a-loader-is-http-and-the-internal-host-behind-a-proxy).

**Fix:** name the proxy with `createServer({ proxy: trustProxy(…) })`
(`trustProxy` is `@softistx/alxia`'s; see
[Behind a proxy](guide/customising-the-server.md#behind-a-proxy)). The
catch-all hands React Router the URL `originalUrl` reads from the trusted
proxy's `X-Forwarded-Proto` and `X-Forwarded-Host`, so an action's
`request.url` already carries the public origin and `jsonActions()` needs no
`origin`. Without a trusted proxy, or when the proxy does not send those
headers, pass the public origin, as a string or as a getter read at each
request (so a value set at startup is found):

```ts
import { jsonActions } from '@softistx/alxia-react-router/errors';

export const { readJson, requireJsonPost, readInput } = jsonActions({
	origin: () => process.env.APP_ORIGIN,
});
```

When the getter returns `undefined`, the request's own origin is used, so
development needs no setting. An empty string is not `undefined`: it is
kept, and every request with an `Origin` is refused.

### Right after start, refusals read in the API's words

For the first seconds after the server starts, a refusal shows the message
the API worded (in its default language, say) instead of the page's language.
It reads right a few seconds later.

**Why:** a language's catalogue is read on first use, and a request waits for
it only up to `firstReadWaitMs` (1.5 seconds by default), counted from when the
read started. A slow API, or a failed read, lets the request go on with the
API's own words; the read carries on in the background (or is retried after
`retryMs`), and the next request finds it held.

**Fix:** read both languages at startup, so the first request finds them held.
In `server.ts`:

```ts
import { catalogue } from './catalogue.server';

catalogue.warm();
```

Raise `firstReadWaitMs` only if the page should wait longer for the first
words; it holds every cold request that long when the API hangs.

### `next` is always `/`

After signing in, the user lands on the home page, whatever page they came
from, and `signInPath(next)` returns `/sign-in` with no `next`.

**Why:** `safeNext` refuses the value and falls back to `/`. It takes a path
of this site only, so these are refused: a value that does not start with
`/`, one that starts with `//` or holds a `\`, a space, a tab or a newline,
a full URL (`https://…`), a value that resolves to another site once its
`..` segments are applied, and one over 2000 characters. The usual cause is a
`next` built from the full URL (`request.url`, `location.href`), or one
that was percent-decoded twice.

**Fix:** pass the path and search alone. In a loader or an action, take them
with `nextOf`, which also drops React Router's `.data` and `_routes`:

```ts
import { nextOf } from '@softistx/alxia-react-router/errors';
import { signInPath } from '@softistx/alxia-react-router/session/model';

throw redirect(signInPath(nextOf(request.url)));
```

[Redirects that stay on the site](guide/session.md#redirects-that-stay-on-the-site)
lists what is refused.

### Sign-in loops on `http://localhost` in Safari

Signing in works in Chromium and Firefox. In Safari the app signs in, redirects, and lands back on the sign-in page, with no error.

**Why:** Safari (WebKit) drops a `Secure` cookie set over `http://localhost`, where the other browsers keep it. The session cookie never arrives, so the next request has no session.

**Fix:** pass `secure: false` in development. `secure: !import.meta.env.DEV` does it, and also drops the `__Host-` and `__Secure-` prefixes, which require `Secure`:

```ts
import { sessionCookies } from '@softistx/alxia-react-router/session';

export const cookies = sessionCookies({
	session: 'my-app_session',
	challenge: 'my-app_challenge',
	secure: !import.meta.env.DEV,
});
```

Never write `secure: false` for a deployed app: the token would travel over HTTP.

### A `__Host-` cookie is dropped

The browser's cookie panel shows no `__Host-` session cookie after a sign-in, or the response's `Set-Cookie` is ignored.

**Why:** a browser accepts a `__Host-` cookie only when it is `Secure`, has `Path=/` and no `Domain`, and the page is served over HTTPS (or `localhost` in Chromium and Firefox, never in Safari). The cookie the package writes always has `Path=/` and no `Domain`, so one of the others is wrong:

- the app is served over plain HTTP, such as a Docker image or a preview opened by its IP address, while `secure` is `true`;
- a proxy in front of the app rewrites or strips `Set-Cookie`, or adds a `Domain` attribute;
- another `Set-Cookie` header of the same name, set by the app, overwrites it.

**Fix:** serve the app over HTTPS, and keep `secure` `true` only there. Read `cookies.names.session` for the exact name, check the response header in the network panel, and make the proxy pass `Set-Cookie` as it is. In development over HTTP, `secure: !import.meta.env.DEV` sets an unprefixed cookie instead.

### A wrong step-up code signs the user out

The user types a wrong code in the step-up dialog and lands on the sign-in page, instead of seeing "wrong code".

**Why:** `@softistx/janus-graphql` answers `CODE_INVALID` with HTTP 401. A caller that redirects to the sign-in page on any 401 takes the wrong code for a dead session, before `stepUp.confirm` sees the error.

**Fix:** in the app's caller, redirect to sign-in only for a session 401 (`UNAUTHENTICATED`), never for a step-up's `CODE_INVALID`. Or set `onSignedOut: 'sign-in'` on `stepUpSteps`: `route()` then redirects only a signed-out user. [Step-up](guide/session.md#call-the-step-up-with-a-caller-that-does-not-sign-out-on-a-401) has the full section.


### `TypeError: statePath(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`

```
TypeError: statePath(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got "/auth/magic-link?…".
```

`statePath` throws it for its own `path`, and so do `ended()` and the `other.path` of `landByLink()`, which build their redirect with `statePath`: their error says `statePath(): …`, not their own name. The message names the call that was made.

**Why:** the page's `path` is the page without its token: the helpers add `?state=…` to it, and a redirect must stay on the site. A path with a query (`/auth/magic-link?token=…`), a fragment, a host or a second leading `/` is refused, which also keeps the token out of the redirect. The message prints the path only up to its `?` or `#`, so the token never reaches a log.

**Fix:** pass the route's own path, as a constant:

```ts
const PATH = '/auth/magic-link';
await links.spendToken(run, { request, language, path: PATH, states });
```

### `TypeError: linkArgs(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`

```
TypeError: linkArgs(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got "/auth/magic-link?…".
```

`linkArgs` throws it for the `path` it is given, before it reads the body. The message names the call that was made.

**Why:** the page's `path` is the page without its token: the helpers add `?state=…` to it, and a redirect must stay on the site. A path with a query (`/auth/magic-link?token=…`), a fragment, a host or a second leading `/` is refused, which also keeps the token out of the redirect. The message prints the path only up to its `?` or `#`, so the token never reaches a log.

**Fix:** pass the route's own path, as a constant:

```ts
const PATH = '/auth/magic-link';
await links.spendToken(run, { request, language, path: PATH, states });
```

### `TypeError: spendToken(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got ….`

```
TypeError: spendToken(): a token page's path must be a path of this site with no query or fragment, starting with a single "/"; got "/auth/magic-link?…".
```

`spendToken` throws it for the `path` of its options, before `run` is called. The message names the call that was made.

**Why:** the page's `path` is the page without its token: the helpers add `?state=…` to it, and a redirect must stay on the site. A path with a query (`/auth/magic-link?token=…`), a fragment, a host or a second leading `/` is refused, which also keeps the token out of the redirect. The message prints the path only up to its `?` or `#`, so the token never reaches a log.

**Fix:** pass the route's own path, as a constant:

```ts
const PATH = '/auth/magic-link';
await links.spendToken(run, { request, language, path: PATH, states });
```

### `TypeError: authLinks(): resetDone must be a path of this site, starting with a single "/"; got ….`

`authLinks` throws when the app starts.

**Why:** `resetDone` is where a password reset leads, so it goes through the
same check as a sign-in's `next`: a URL, `//host` or a path without its
leading `/` is refused.

**Fix:** pass a path of the app, with a query if it needs one:

```ts
authLinks({ signIn, resetDone: '/sign-in?password-reset=1' });
```

### `Type '…' is not assignable to type 'undefined'` passing a context to a step

`tsc` refuses `signIn.signOut(request, { context: alxiaOf(context) })`, or the
`context` of `revokeSession`, `landReplacing`, `signInStep`, `landByLink` or
`afterReset`, with:

```text
Type 'AlxiaContextOf<…>' is not assignable to type 'undefined'.
```

**Why.** The flow was built with `signInFlow<Lang>(…)`. Giving one type
argument stops TypeScript from inferring the second, `C`, the caller context,
which then keeps its default, `undefined`. Every step's `context` is then
typed `undefined`.

**Fix.** Write both type arguments, or none, and let `L` and `C` be inferred
from `errors` and the annotated third parameter of `revoke`:

```ts
type Caller = AlxiaContextOf;

export const signIn = signInFlow<Lang, Caller>({
	// …
	revoke: (token, request, caller) => revokeAtApi(token, caller),
});
```

### A token page's token shows in a Referer or a search result

The token page's URL appears in another site's logs, or a search engine lists
it.

**Why:** the page answered without `TOKEN_PAGE_HEADERS`, or only for its
document and not its `.data` response.

**Fix:** set the headers on the route:

```ts
import { TOKEN_PAGE_HEADERS } from '@softistx/alxia-react-router/session';

export const headers = () => TOKEN_PAGE_HEADERS;
```

### A subscription answers 401

`{"errors":[{"message":"Sign in to continue.","extensions":{"code":"UNAUTHENTICATED"}}]}`

**Why:** `getToken(request)` returned `null`, `undefined`, `''` or a token with a
line break: the browser sent no session cookie (signed out, expired, or a
cross-site request with a `SameSite=Lax` cookie), or `getToken` reads another
cookie than the one the sign-in wrote.

**Fix:** return the token the loaders use, and send the cookie with the request
(`credentials: 'include'` for a cross-origin client):

```ts
getToken: (request) => cookies.token(request),
```

### A subscription answers 403 `This operation is not allowed.`

**Why:** `operationName` is not a key of `allow`. The proxy runs only the
documents the server holds; a `query` the client sends is ignored.

**Fix:** list the name with its document, and send that name:

```ts
createSubscriptionProxy({ endpoint, allow: { RoomEvents: document }, getToken });
```

### A subscription answers 403 `Cross-site request refused.`

**Why:** the request's `Origin` is not the app's own, or its `Sec-Fetch-Site` is
`cross-site`, or `same-site` (another subdomain of the same site: only `same-origin` and `none` pass). Behind a TLS-terminating proxy
the request's own origin can read `http://`.

**Fix:** call the route from the app's own pages, or give the proxy the public
origin:

```ts
createSubscriptionProxy({ endpoint, allow, getToken, origin: 'https://app.example.com' });
```

### A subscription answers 415 `Send the request as application/json.`

**Why:** a POST with another `Content-Type`, or none.

**Fix:** send `Content-Type: application/json` (`graphql-sse` does), or use GET.

### A subscription answers 400 `The request is too large.`

**Why:** the body is over 64 KiB, the query string over 16 KiB, or `variables`
over 16 KiB.

**Fix:** send less in `variables`; a document does not belong in the request,
the server holds it.

### A subscription answers 400 `The request is not valid JSON.`

**Why:** the POST body, or the `variables` parameter of a GET, is not JSON.

**Fix:** send `JSON.stringify({ operationName, variables })`, and `variables`
JSON-encoded in a GET.

### A subscription answers 400 `The request must be a JSON object.`, `Send an "operationName".`, `"operationName" must be a string.` or `"variables" must be an object.`

**Why:** the body is an array or a scalar, `operationName` is missing or not a
string, or `variables` is not an object.

**Fix:** send `{ "operationName": "RoomEvents", "variables": { … } }`.

### A subscription answers 500 `The proxy's upstream headers are not valid …`

**Why:** a value of `headers` (a forwarded `Accept-Language`, a secret from the
environment) holds a line break, or a name is not a header name, or the
`headers` function threw (for example `alxiaOf(context)` on a request served
without alxia's context). The answer's text is fixed: nothing from the error
reaches the browser.

**Fix:** trim or validate the value before it goes in `headers`, and guard the
context (`context ? alxiaOf(context).ip : null`); read the error in your own
log by catching inside the function.

### A subscription answers 429 with `retryAfter`

The API's rate limit answered. The proxy passes it on and never retries.

**Fix:** have the client wait `Retry-After` seconds (also `retryAfter` in the
body) before it subscribes again.

### A subscription answers 502

**Why:** the API is unreachable, answered 5xx, or answered something that is
not `text/event-stream` (a proxy in front of it, or a wrong `endpoint`).

**Fix:** post the document to the `endpoint` by hand with the same headers; it
must answer with `Content-Type: text/event-stream`.

### The stream ends with `The API stream failed.`

**Why:** the upstream stream broke, or sent an event of more than 1 MiB with
no blank line ending it.

**Fix:** read the API's logs; a subscription's events are small and end with a
blank line.

### Events arrive in bursts, or the stream closes after a few seconds

**Why:** a proxy or CDN between the app and the browser buffers the response,
or closes an idle connection (Bun's `idleTimeout`, 10 seconds by default,
shorter than the 15 second `heartbeatMs`; a load balancer's timeout)
because `heartbeatMs` is longer than it.

**Fix:** set `listen: { idleTimeout: 30 }` in `createServer` (and
`idleTimeout: 30` on the API's `listen`), keep `heartbeatMs` shorter than the
shortest idle timeout on the path, turn response buffering off for the
route (nginx `proxy_buffering off`; the route already sends `X-Accel-Buffering: no`), and do not compress the
route's responses.

### The step-up confirm answers `throttled` with `retryAfter`

**When:** a code is refused with `extensions.reason: 'throttled'` (or a 429),
sometimes with `attemptsLeft: 0`.

**Why:** the shared window of code attempts is spent. It is not a lockout of
this challenge: its tries stay. Since 0.51, `attemptsLeft: 0` with no `reason`
is a spent challenge (`error: 'expired'`), never a lockout, and `locked` is
always `false`: a locked screen never shows anymore.

**Fix:** word `error: 'throttled'` from `retryAfter` (seconds) and let the
user send the code again after it; do not treat `attemptsLeft: 0` as a lockout.

```ts
if (answer.error === 'throttled') showWait(answer.retryAfter); // seconds
else if (answer.error === 'expired') askForNewCode();
```

### The sign-in code page says "Invalid code" with no wait after many tries

**When:** the API limits second-factor tries per account and refuses past the
limit with the invalid-code code, `extensions.reason: 'throttled'` and
`retryAfter` (seconds), on a version before `signInFlow`'s `codeRefusal` read
`reason`.

**Why:** `codeRefusal` only looked at the code and the tries left, so a
throttled refusal read as a wrong code.

**Fix:** update `@softistx/alxia-react-router`. `codeRefusal` now answers "Too many
tries, wait N min." (N is `retryAfter` rounded up to minutes), or "Try again
later." with no `retryAfter`. Word it yourself with `signInFlow({ throttled })`.

### The code field's Confirm stays enabled during a throttled wait

**When:** the sign-in's second-factor page shows "Too many tries, wait N min."
but Confirm can still be pressed, on a version before 0.78.

**Why:** `signInStep`'s stayed answer carried only `formError`; the wait in
seconds never reached the page.

**Fix:** update `@softistx/alxia-react-router`. A throttled refusal (`reason:
'throttled'`) now adds `throttled: true` and `retryAfter` (seconds, when the
API gives them) beside `formError`: pass `error="throttled"` and `retryAfter`
to the code field.

### The step-up dialog stays on "confirming" after the code was accepted

**Why:** `useStepUpReplay` keeps the dialog open, confirming, until the answer
of the replayed action arrives. A `replay()` that posts nothing (no pending
action, a guard that returned early) produces no answer, so nothing ends it.

**Fix:** make `replay` post the refused action, or call `cancel()` when it has
nothing to send.

### The consent page's HTML has no `Cache-Control: no-store`

**When:** `curl -sI` on the consent page shows no `Cache-Control: no-store` on the document, while the `.data` requests of the same route carry it. The page holds the pending request and the viewer's details, so a shared cache could keep them.

**Why:** a route with no `headers` export gets only the loader's `Set-Cookie` headers on its document response; React Router copies the rest only through `headers`.

**Fix:** export the loader's headers from the consent route, as the [consent guide](guide/oauth.md#the-routes-server-side) does:

```ts
export function headers({ loaderHeaders }: Route.HeadersArgs) {
	return loaderHeaders;
}
```

### The consent page shows "expired" right after a decision

**When:** a viewer allows or denies a client and, before the browser reaches the client's callback, the page replaces itself with the expired state.

**Why:** the decision spends the request, so the route's loader reloaded after the action's submission and the API no longer knew the request.

**Fix:** export `consentShouldRevalidate` from `@softistx/alxia-react-router/oauth` as the route's `shouldRevalidate`:

```ts
import { consentShouldRevalidate } from '@softistx/alxia-react-router/oauth';

export const shouldRevalidate = consentShouldRevalidate;
```

### A decision answers `ok: false` with an empty `error`

**When:** `useConsent` leaves `error` unset and the card does nothing after a click.

**Why:** an empty `error` goes with `stepUp: true` (the session needs confirming: the dialog opens, and the decision is posted again once confirmed) or `expired: true` (the API no longer knows the request). If neither dialog nor expired state shows, the page did not pass `dialogProps` to its step-up dialog or did not render `expired`.

**Fix:** render `<StepUpDialog {...dialogProps} />` and the `expired` state beside the card.

### Approving a consent request answers 400 `Bad consent request`

**When:** the viewer clicks Allow and the action answers 400 with the body `Bad consent request`, though Deny works.

**Why:** the body is not `{ intent, id }` with a non-empty `id`, or, for an approval, its `bound` is wrong. With `requireBound: true` an approval without a `bound` is a 400, and so is a `bound` that is not `{ type, id }` of two non-empty strings. The usual cause is `onClick={approve}`: the hook then receives the click event, which binds nothing, so no `bound` is sent. A denial never needs one.

**Fix:** call `approve` with the picker's choice:

```tsx
<button type="button" onClick={() => approve({ type: 'workspace', id: workspace })}>Allow</button>
```

See [the consent guide](guide/oauth.md#binding-the-grant-to-something-the-user-picks).

### Every consent request shows the expired state with `requireBinding`

**When:** `oauthConsent({ requireBinding: true })` answers `pending: null` (a 404) to a request the browser has just opened through `/oauth/authorize`.

**Why:** the browser holds no binding cookie. `mcpRelay` sets it only when the API's redirect names your own origin and your consent path, and `Location` is compared with the origin the client asked for, which is `http://` behind a proxy that ends TLS when `createServer({ proxy })` trusts none (the cookie is then plain, and the HTTPS page reads only the `__Host-` one). (A bad `origin` given to `oauthConsent` throws `TypeError: oauthConsent: origin must be an http(s) origin, got "…"` at start.) `oauthConsent` has the same blind spot: it names the cookie by its request's scheme unless it is given `origin`. Also: `consent: false`, a different `consent.path`, or a relay that does not sit in front of `/oauth/authorize`.

**Fix:** give the relay the public origin and the path, then check the `Set-Cookie` of the authorize answer (`curl -si '<app>/oauth/authorize?…'` shows `__Host-alxia_oauth_request=…`):

```ts
mcpRelay({ api, secret, consent: { origin: 'https://app.example', path: '/oauth/consent' } });
oauthConsent({ /* … */ requireBinding: true, origin: 'https://app.example' });
```

### `oauthConsent` treats a failing `find` as an expired request

**When:** every failure of `find` renders the expired page, or a real "unknown request" is thrown to the error page.

**Why:** only an API refusal that `notFound` accepts (a 404 by default) means "unknown request"; anything else is thrown.

**Fix:** pass `notFound: (error) => error.code === '<your API's code>'` when your API words it with another status.

### `oauthGrants` `revoke` throws instead of answering `already-revoked` or `step-up`

**When:** revoking a connected app rejects with the API's error, though the grant is gone or the session needs confirming.

**Why:** `revoke` recognises an unknown grant by `notFound` (a 404 by default) and a stale session by the code `stepUpRequired` (`STEP_UP_REQUIRED` by default), both read from an `ApiError`. An API that words them with another status or code, or a call that throws something that is not an API error, is rethrown.

**Fix:** pass `notFound: (error) => error.code === '<your API's code>'` and `stepUpRequired: '<your API's code>'`, and let the API's errors through as they are.

### The decision fails with "The API answered a redirect that is not an address"

**When:** approving or denying throws instead of sending the browser to the client's callback.

**Why:** `oauthConsent` follows a callback only when it is an `http:` or `https:` address (a `javascript:` or `data:` one would run in your page). The `redirectTo` your `approve` or `deny` returned was something else, or not a string.

**Fix:** return the API's `approveOAuthRequest` / `denyOAuthRequest` object as is (`{ redirectTo }`), and check the client's registered redirect URI is an http(s) address.


### `TypeError: mcpRelay: consent.path must start with "/"` or `consent.origin must be an http(s) origin`

**When:** the server declares `mcpRelay({ …, consent })`.

**Why:** `consent.path` is the consent page's path and `consent.origin` the app's public origin; either is malformed.

**Fix:** `consent: { path: '/oauth/consent', origin: 'https://app.example' }`, or `consent: false` to turn the binding cookie off.

### An MCP or OAuth request answers 502

The API refused the connection, reset it, or sent no valid response.

**Fix:** check `api` and that the API is running and reachable from the app.

### An MCP or OAuth request answers 413

The body is over the relay's limit: 256 KiB on `/mcp`, 64 KiB on `/oauth/*`.
The API never saw the request.

**Fix:** send less. A client cannot raise the limit; it is part of
`mcpRelay`.

### An MCP or OAuth request answers 504

The API sent no response headers within `timeout` (60 000 ms by default).

**Fix:** check the API is up and that `api` points at it. A tool that really
needs longer to start answering is a reason to pass a larger `timeout` to
`mcpRelay`.

### `403 {"error":"proxy_secret_required"}` on `/mcp` or `/oauth/token` of the API

**When:** an MCP client, or the relay, gets a 403 from the API on one of the relayed paths.

**Why:** the API guards `MCP_RELAY_PATHS` with `requireProxySecret`, and the request did not carry the secret header with the right value: it went to the API directly, or the relay's `secret` differs from the API's (a trailing newline, a rotation not finished).

**Fix:** reach the paths through the app, and give `mcpRelay` the same `secret` the API's `requireProxySecret` holds. See [the MCP guide](guide/mcp.md#let-the-api-accept-them-from-the-relay-alone).

### The API sees the proxy's address for every MCP client

`mcpRelay` forwards `ctx.ip` as `X-Forwarded-For`. Behind a load balancer,
`ctx.ip` is the balancer's unless the app is told to trust it.

**Fix:** `createServer({ proxy: trustProxy({ trusted: [...] }) })` from
`@softistx/alxia`, listing the balancer's addresses.

### `400 size_mismatch` from the media proxy

The `Content-Length` of the `PUT` is not a number (`-1`, `abc`). The API was not
called. A browser's `fetch` of a `File` or `Blob` sets a valid one; a hand-made
request or a proxy that rewrites headers may not.

**Fix:** send the real byte count, or none at all if `allowUnsized` is set.

### `401 unauthenticated` from the media proxy

`getToken` returned nothing for a `PUT` or `DELETE`. A read goes on without a
session; a write does not. The API was not called.

**Fix:** sign in; check `getToken` reads the cookie the session sets. If the API
authorizes the write by something else (a grant in a header), set
[`anonymous: true`](guide/media.md#writing-without-a-session) instead of
returning a placeholder token.

### `403 forbidden` from the media proxy

The request is cross-site: a foreign `Origin`, or a `Sec-Fetch-Site` other than
`same-origin` or `none`. The API was not called.

**Fix:** call `/media` from the app's own pages. Behind a proxy that changes
the host, pass `origin` (the app's public origin).

### `403 header_required` from the media proxy

A `PUT` or `DELETE` lacks a header listed in `requireHeaders`, or carries another
value. The API was not called.

**Fix:** send the header from the page's upload code
(`headers: { 'x-example-client': 'example-ui' }`), or remove it from
`requireHeaders`.

### Crop parameters of an upload do not reach the API

The proxy forwards no query string unless `forwardQuery` lists it.

**Fix:** `forwardQuery: ['x', 'y', 'size']` (or `true`), and send the parameters
from the page with `uploadMedia(kind, file, { query: { x: 0.4, y: 0.6 } })`.

### `404 not_found` from the media proxy

The path is not one of the media routes: the kind is not a key of `kinds`, the
key is not a UUID, or the method does not fit the path (`PUT` takes no key,
`DELETE` needs one). The API was not called.

**Fix:** add the kind to `kinds`, and check the URL is `/media/<kind>/<key>`.

### The avatar shows initials, though the user has a Clavix picture

`accountPictureRelay` answers something other than 200 for that user; the avatar falls back to initials on any failure. Open `accountPictureUrl(id, version)` in a signed-in tab and read the status:

- **302 to the sign-in**: `hasSession` is false, or the API answered 401 (an expired or unsigned token: check `signRequest` sets `Authorization` and, for a DPoP-bound token, `DPoP`; with `send`, check the sender answers the nonce challenge and retries).
- **403 `forbidden`**: the request is cross-site (an `<img>` on another origin) or `origin` is wrong behind a proxy.
- **404 `not_found`**: the id or `v` is malformed (`v` is digits only, at most 13, so a date in milliseconds fits; build the address with `accountPictureUrl`, never by hand), the route's param is not named `accountId`, or the API says there is no picture or the viewer may not see it (`authorize`).
- **502 or 504 `unavailable`**: `upstream` is wrong (check the API serves `/media/accounts/:accountId/picture`, or set `apiPath`), the API is down, or it redirected.
- **503**: the API could not reach Clavix.

**Fix:** the relay must answer 200 for a signed-in user with a picture. See [Account pictures](https://github.com/softistx/alxia/blob/develop/packages/react-router/docs/guide/media.md#account-pictures).

### `405 method_not_allowed` from the media proxy

`proxyMediaRead` takes `GET` and `HEAD`, `proxyMediaWrite` takes `PUT` and
`DELETE`; the `Allow` header says which. Exporting both as the wrong one of
`loader` and `action` gives this.

**Fix:** `export const loader = … proxyMediaRead`, `export const action = …
proxyMediaWrite`.

### `411 length_required` from the media proxy

The `PUT` has no `Content-Length`: its body is a stream (chunked), so its size
is not known before the bytes go. The proxy refuses it before the API is
called.

**Fix:** upload a `File` or `Blob`, which declares its length. A server-side
caller that must stream sets `allowUnsized: true`, at the price of the API
holding the body in memory up to the kind's `maxBytes`.

### `413 too_large` from the media proxy, and the API saw nothing

The request declared a `Content-Length` over the `maxBytes` you gave for that
kind in `kinds`. The body has `limit`, that `maxBytes`.

**Fix:** send a smaller file, or raise `maxBytes` in `kinds` together with the
kind's own on the API.

### `MediaUploadError` with reason `network`, `aborted` or `invalid_response`

`uploadMedia` (`@softistx/alxia-react-router/media/client`) rejects with a `MediaUploadError` whose `status` is `0` for `network` (the request got no answer: offline, a blocked request, a CSP `connect-src` that lacks `'self'`) and for `aborted` (the `signal` fired, or was already aborted). `invalid_response` is a 2xx whose body is not `{ key, contentType, size }`, which happens when an `onSuccess` hook of the route reshapes the answer: return `key`, `contentType` and `size` from it, or read the answer yourself. `timeout` is a 504 from the proxy, or `timeoutMs` elapsing.

```ts
import { MediaUploadError, uploadMedia } from '@softistx/alxia-react-router/media/client';

try {
	await uploadMedia('files', file, { timeoutMs: 120_000 });
} catch (error) {
	if (error instanceof MediaUploadError && error.reason === 'aborted') return; // not a failure to show
	throw error;
}
```

### `MediaUploadError.retryAfter` is `undefined` on a 429

`retryAfter` is the `Retry-After` header of the refusal, in seconds (an HTTP date is converted to the seconds left). It is `undefined` when the answer has no such header or its value is neither whole seconds nor a date, so keep a default wait for that case. If a reverse proxy in front of the app drops the header, let it through; the media proxy itself forwards `Retry-After`. When the page and the API are on different origins, the browser hides the header unless the response sends `Access-Control-Expose-Headers: Retry-After`.

```ts
if (error instanceof MediaUploadError && error.reason === 'rate_limited') {
	const seconds = error.retryAfter ?? 60;
}
```

### A media file is fetched again on every page view

A middleware sets `Cache-Control: no-store` on every response, `/media`
included, and replaces the API's year-long `private` cache header.

**Fix:** exempt the `/media` prefix from that middleware.

### `500 proxy_misconfigured` from the media proxy

The `headers` function threw, or returned a name or value no header can hold,
or `getToken` threw; `onRefusal` or `onSuccess` threw; `timeout` is not
`Infinity` or a number from 1 to 2147483647; or `requireHeaders` names a header
no request can hold (a space or a colon in the name). The `message` says which.

**Fix:** fix the function or the option; check that a header value has no line
break.

### `502 unavailable` from the media proxy

The API is unreachable (`api` is wrong or the API is down), the client left
before the answer (the request was aborted), or the API answered with a
redirect, which the proxy never relays to the browser. A failed read of the
API's refusal body (the connection drops while `onRefusal` is waiting for it)
also gives this 502, and it does not go through `onRefusal`.

**Fix:** check `api` and, for a redirect, that `apiPrefix` is the path the API
mounts the routes at (a redirect to a trailing slash or another host is
usually a wrong prefix).

### `504 unavailable` from the media proxy

The API sent no response headers within `timeout` (60 s by default). The
upstream request was aborted. An upload is answered only after its whole body,
so a large file on a slow link can reach it.

**Fix:** find why the API is slow; for large uploads raise `timeout` on the
options.

### `Blocked request. This host ("…") is not allowed.`

Vite's dev or preview server answers it, with a 403.

**When:** the app is opened on a hostname other than `localhost`, such as a
dev tunnel's public name.

**Why:** Vite only serves `localhost` and `.localhost` unless
`server.allowedHosts` (and `preview.allowedHosts`) lists the host.

**Fix:** list the host in `DEV_ALLOWED_HOSTS`, comma-separated (a leading dot
allows the subdomains too), or in the `allowedHosts` option of `alxia()`:

```sh
DEV_ALLOWED_HOSTS=my-app-mac.example.com bun run dev
```

```ts
alxia({ allowedHosts: ['my-app-mac.example.com'] });
```

`.example.com` lets any subdomain reach the dev server; prefer exact names.

See [Dev tunnels](../README.md#dev-tunnels-and-other-hostnames).

### `HelpPanel` stays on `loading` and shows no sheet

The help button reports `loading: true` after an open and the sheet never
appears. No error is raised.

**When:** `load` resolved a bundle with neither `language` nor
`fallbackLanguage` (default `en`) as a key.

**Why:** the panel has no flows to show, so it keeps waiting rather than
opening an empty sheet.

**Fix:** key the bundle by the languages the app speaks, or pass
`fallbackLanguage` for one it has:

```ts no-check
<HelpPanel fallbackLanguage="fr" load={() => import('./help').then((m) => m.bundle)} />
```

### `HelpPanel`: "Property 'sheetProps' is missing" or "Type '{ ... }' is not assignable to type 'undefined'"

Two compile errors on the same prop, depending on the sheet:

- `Property 'sheetProps' is missing in type ... but required in type ...`
- `Type '{ itemId: string; }' is not assignable to type 'undefined'` (on `sheetProps`)

**Why:** `HelpPanel` is generic over the props of the sheet `loadSheet` resolves.
A sheet declaring required props beyond `HelpPanelSheetProps` makes `sheetProps`
required; a sheet with none takes no `sheetProps`.

**Fix:** match the two. Pass `sheetProps` for a sheet that needs data, or drop
it, or add the props to the sheet's type, for one that does not:

```tsx no-check
// the sheet is `HelpPanelSheetProps & { itemId: string }`
<HelpPanel loadSheet={() => import('./help-sheet')} sheetProps={{ itemId }} /* … */ />
```

See [passing data to the sheet](guide/help.md#passing-data-to-the-sheet-sheetprops).

### `HelpPanel` reports a `loadSheet` module without a default export

`onLoadError` receives an error saying `loadSheet` must resolve a module with a
default export, and the next open retries.

**When:** `loadSheet` resolves a module with no `default` export.

**Why:** the panel renders the default export of the module.

**Fix:** export the sheet as the module's default, taking `HelpPanelSheetProps`
(see the [lazy panel](guide/help.md#the-lazy-panel-helppanel)).

### `The OIDC environment is not usable:` (clavixRoutes)

`clavixRoutes` reads `CLAVIX_ISSUER`, `CLAVIX_CLIENT_ID`, the secrets
(`CLAVIX_CLIENT_SECRET[_FILE]`, `CLAVIX_SESSION_SECRET[_FILE]`) and
`CLAVIX_AUDIENCE` at boot (`await clavix.ready()`) or on the first request, and lists every problem
in one `OidcEnvError` (`problems`). Set each variable it names; a `_FILE`
secret must be readable by its owner only. A failed read is not cached: the
next request reads again. See the [Clavix guide](guide/clavix.md#set-it-up).

### `clavixRoutes(): api.publicUrl is not an absolute URL.`

`api.publicUrl` (or `api.internalUrl`, named in the message) is not a URL
`new URL()` reads. Give the address with its scheme, such as
`https://api.example.com`. The same entry covers `api.publicUrl must be an
http(s) URL with no query or fragment`: pass the origin and path only; the
GraphQL path is `api.graphqlPath`.

### `clavixRoutes(): refusing to sign a call to … it is not api.publicUrl or api.internalUrl.`

`ClavixOriginError`: `sendOf` or a relay's `fetch` was given a URL outside the
API's two addresses, and a DPoP-bound token never goes to another origin. Build
the URL with `clavix.apiUrl(path)`, or fix `api.publicUrl` / `api.internalUrl`
when the API really lives elsewhere (a media relay's `api` option must be the
same address as `api.internalUrl`).

### `SessionExpired`, a 503 from the GraphQL client, or a 401 `session-expired`

The session ended and cannot be refreshed. `sendOf` throws `SessionExpired`
whose `answer` is a redirect to sign-in for a GET and a 401 `{ "code":
"session-expired" }` otherwise. A GraphQL client that turns every `fetch` error
into a 503 hides it: read the viewer with `clavix.viewer(request, load)`, which
throws the answer whatever the client did, or return `error.answer` from the
loader. See [the guide](guide/clavix.md#the-viewer-without-the-plumbing).

A 503 while Clavix is down is not this: the session is kept, `sendOf` and
`viewer` throw an `OidcError` whose `transient` is `true`, and the media and
subscription relays answer 503 `unavailable`. Nothing to fix in the app; the
next request after Clavix answers again refreshes the token.

### A step-up is refused with `acr-mismatch` or `subject-mismatch` (clavixRoutes)

The callback sent the visitor to the sign-in page with a refusal notice and a support reference
(`OidcError` code `acr-mismatch` in the log).

**Why:** the id token's `acr` is missing or is not in `stepUp.acrValues`, or the user who came
back is not the one signed in (`subject-mismatch`). Clavix answers with the weakest requested
value the session meets (`urn:clavix:acr:mfa`, or `phr` for a passkey), so list the values the
app accepts. The live session is kept, and `landing` shows the notice with `next` kept.

### The user is signed out about every access-token lifetime (clavixRoutes)

A response of a request that refreshed the session went out without the rotated
cookie, so the browser kept the spent refresh token, presented it at the next
refresh, and Clavix revoked the grant as a reuse.

**Fix:** mount the middleware once, in the root route, instead of calling
`withRefreshedCookies` in each route:

```ts
// app/root.tsx
export const middleware = [clavix.middleware];
```

See [the refreshed cookie on every response](guide/clavix.md#the-refreshed-cookie-on-every-response).
A refresh that first happens after a streamed response started cannot set a header:
read the session in an awaited loader (the root's `viewer`).

### The sign-in page redirects straight to Clavix and never shows

That is the provider-only default: `clavix.landing` throws a redirect to the
start route when it has nothing to say. It shows the page after a sign-out, a
refused sign-in, an expired session, or with `otherMethods: true`. See
[the sign-in page](guide/clavix.md#the-sign-in-page).

### `Cannot find module '@softistx/material/components'` from `/clavix/react`

`ClavixNoticeAlert` and `ManagedIdentityCard` are built on `@softistx/material`,
an optional peer, so a server that imports only `/clavix` never needs it.
Install `@softistx/material` 3.357.0 or later in the app that imports
`/clavix/react`. A loader or a server module should import `/clavix`, not the
React entry (`clavixAccountUrl` and `clavixAccountMessages` are in both).

### The support reference shows twice on the sign-in page

`ClavixNoticeAlert` draws a refusal's reference itself. Inside an `AuthCard` or
an `AccountFrame` that also gets `noticeReference`, the card draws it too. Use
one: the alert in the card's content, or the card's `notice`, `noticeTone` and
`noticeReference={clavixNoticeReferenceOf(notice)}`. See
[the sign-in page](guide/clavix.md#the-sign-in-page).
