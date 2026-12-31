# @softistx/alxia

> Released as `@alxia/core` up to 0.27.0; `@softistx/alxia` from 0.28.0.

## 0.30.1

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.

## 0.30.0

### Minor Changes

- [#1233](https://github.com/softistx/alxia/pull/1233) [`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A plugin with a prefix of its own no longer gives its `bodyLimit()` to the host's routes declared after `plugin()`: the limit, and its early 413, stay with the plugin's routes, as a group's do. A plugin without a prefix is unchanged.
  
  **It can change your app**: a host route declared after such a plugin, with no limit of its own, may become unbounded. Call `app.bodyLimit()` on the host. See "Upgrading", 0.30.0.

## 0.29.2

### Patch Changes

- [#1135](https://github.com/softistx/alxia/pull/1135) [`6afe2fc`](https://github.com/softistx/alxia/commit/6afe2fcf85a331af5133305d973c2b748f8b2b5e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Answer `400 Bad Request` when Bun hands `serve()` a request whose URL is not absolute (an HTTP/1.0 request with no `Host`, or a `Host` that carries userinfo), instead of throwing `TypeError: Invalid URL` and answering 500.

## 0.29.1

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.

## 0.29.0

### Minor Changes

- [#1006](https://github.com/softistx/alxia/pull/1006) [`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `ctx.timeout(seconds)`: it gives the request being served `seconds` of idle time (`0` for none) through Bun's `server.timeout`, bound to the request Bun handed over. Under a `bodyLimit` `ctx.request` is a copy that Bun ignores, so `server.timeout(ctx.request, …)` did nothing there, and a GraphQL operation could not extend its own idle time. A resolver now calls `context.timeout(150)` (graphql forwards it in the server context). It does nothing without a server (`app.request`).

## 0.28.0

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

## 0.27.0

### Minor Changes

- [#888](https://github.com/softistx/alxia/pull/888) [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `app.bodyLimitInForce` reads the `bodyLimit()` a route declared next would get (`undefined` when none; a group's app reports the one it inherits), without declaring a route. `@alxia/graphql` uses it to validate an inherited limit before it declares its endpoint.

### Patch Changes

- [#888](https://github.com/softistx/alxia/pull/888) [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the GraphQL mentions follow @alxia/graphql's move onto graxia.

## 0.26.0

### Minor Changes

- [#863](https://github.com/softistx/alxia/pull/863) [`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `dayIn(timeZone, now?)`, the `YYYY-MM-DD` an instant falls on in an IANA time zone, and `startOfDayIn(timeZone, now?)`, the instant that day began there (DST-safe).

## 0.25.0

### Minor Changes

- [#814](https://github.com/softistx/alxia/pull/814) [`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `describeDevice(ua, { separator?, fallback? })` takes a separator in place of the English ` on ` and a fallback in place of an unknown agent's first 40 characters; `deviceKind(ua)` and `parseDevice(ua)` give the kind (`phone`, `tablet`, `computer`); and the new `@alxia/core/device` subpath exports them with no Node module, for a browser bundle. The default output is unchanged. Fixes [#808](https://github.com/softistx/alxia/issues/808).

## 0.24.0

### Minor Changes

- [#780](https://github.com/softistx/alxia/pull/780) [`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740) Thanks [@SteveGT96](https://github.com/SteveGT96)! - New `describeDevice(ua: string | null): string | null`: a User-Agent as words a person reads, `'Chrome on macOS'`. Browsers are tried in the order Edge, Opera, Firefox (also `FxiOS`), Chrome (also `CriOS`), Safari; systems are Windows, iOS, Android, macOS, ChromeOS, Linux. The browser or the system alone when only one is known, `null` for an empty agent, the first 40 characters of an unknown one.

## 0.23.0

### Minor Changes

- [#752](https://github.com/softistx/alxia/pull/752) [`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `requireProxySecret({ paths, secret })` keeps some paths for a relay: a request to one of them without the relay's shared secret header answers 403 `{ error: 'proxy_secret_required' }` (a problem under `errors: 'problem'`), and every other path goes on. The secret is validated when declared, like `trustProxy({ secret })`'s. `MCP_RELAY_PATHS` lists the MCP and OAuth paths a UI host relays to its API, and `OAUTH_LIMITED_PATHS` the four OAuth endpoints a reverse proxy rate-limits.

## 0.22.0

### Minor Changes

- [#748](https://github.com/softistx/alxia/pull/748) [`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `forwardedIp` takes an optional `secret: { header, value, appliesTo? }`: the forwarded address is honoured only from a trusted connection whose header holds the shared secret (SHA-256 digests compared with `timingSafeEqual`), and the connection's address answers otherwise. Like `trustProxy({ secret })`, it is validated when declared: an empty, unset, short or padded `value` and a reserved `header` throw `forwardedIp: secret.…`, so an unset variable never turns the check off (leave `secret` out to go without); `value` may be a list for a rotation. `appliesTo(url)` limits the check to some routes (every request by default). `@alxia/proxy` never forwards the secret header upstream. `ForwardedIpSecret` is exported.

## 0.21.1

### Patch Changes

- [#689](https://github.com/softistx/alxia/pull/689) [`72bd16e`](https://github.com/softistx/alxia/commit/72bd16e4638a1c3f155c66337e7176f0d94d5660) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document trusted proxies behind a Cloudflare Tunnel: list the proxy network, not the `cloudflare` keyword.

## 0.21.0

### Minor Changes

- [#675](https://github.com/softistx/alxia/pull/675) [`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(core): `parseTrustedProxies(raw)` turns a comma-separated env list into the entries `trustProxy` takes: trimmed, the keyword `cloudflare` (any case) expanded to `cloudflareRanges`, IPv4 and IPv6 addresses and CIDR ranges validated; an empty entry, an invalid one or a range that trusts every address throws an error naming it ([#674](https://github.com/softistx/alxia/issues/674))

## 0.20.0

### Minor Changes

- [#662](https://github.com/softistx/alxia/pull/662) [`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(core): `cloudflareRanges` (Cloudflare's published IPv4 and IPv6 edge ranges, frozen) and `cloudflareRangesFetched`, for `trustProxy({ trusted: [...cloudflareRanges, '172.16.0.0/12'] })` behind Cloudflare and a reverse proxy; a "Behind Cloudflare and a reverse proxy" guide section and a troubleshooting entry; a nightly check that the lists have not changed ([#661](https://github.com/softistx/alxia/issues/661))

## 0.19.0

### Minor Changes

- [#515](https://github.com/softistx/alxia/pull/515) [`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `unchecked`, a schema that accepts any value, to declare a status in `responds()` without checking its body: `responds({ 200: Item, 400: unchecked })` ([#514](https://github.com/softistx/alxia/issues/514)).

## 0.18.1

### Patch Changes

- [#509](https://github.com/softistx/alxia/pull/509) [`0529d46`](https://github.com/softistx/alxia/commit/0529d466895b2570aa5ef0725c7699c290bf217f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `use()` after `health()` no longer warns, in dev, that the middleware does not run on the probes: they are declared before it on purpose.

## 0.18.0

### Minor Changes

- [#506](https://github.com/softistx/alxia/pull/506) [`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `health()` takes `format: 'text'` (answers `ok` / `unavailable` as `text/plain`), `ready: false` (mounts liveness alone, without `/ready`) and `live` (a check the liveness probe runs within `timeout`: 503 `{ status: 'down' }` when it fails). `LivenessFailure` is exported.

## 0.17.1

### Patch Changes

- [#406](https://github.com/softistx/alxia/pull/406) [`fa09b42`](https://github.com/softistx/alxia/commit/fa09b428690e74b3d3416aa08ec09e8ea5aa71ce) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Note in the `idleTimeout` option's docs that Bun's default is 10 s and an idle SSE stream needs more.

## 0.17.0

### Minor Changes

- [#403](https://github.com/softistx/alxia/pull/403) [`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `app.file(path, file, { precompressed })` serves the `.br`, `.zst` or `.gz` copy beside a file given as a path on disk to a client that accepts it, as `app.static` does, with `Content-Encoding` and `Vary: Accept-Encoding`. `precompressed` moves from `StaticOptions` to `FileOptions`, which it extends: nothing changes for `static`.

## 0.16.0

### Minor Changes

- [#342](https://github.com/softistx/alxia/pull/342) [`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A declared oversize body is refused where `bodyLimit()` stands. A request whose `Content-Length` is over the limit is refused at the last `bodyLimit()` in force for the route, or at the head of a route's own middlewares for a `bodyLimit` option, or where a plugin declared it, before any byte is read: the middlewares before that step run, the ones after it and the handler do not. **Breaking:** a middleware that answers a refusal in its own format, or that must see the refused request, goes before `bodyLimit()`; a route that never read its body now answers 413 to an oversize declared one. A `Content-Length` is read as plain digits (`1e3` and `0x10` are no longer lengths) and a chunked body is still cut at the read. The step is shown as `bodyLimit` in the dev route table. See [Upgrading](https://github.com/softistx/alxia/blob/develop/packages/core/docs/upgrading.md#0160).

## 0.15.1

### Patch Changes

- [#266](https://github.com/softistx/alxia/pull/266) [`ef80a76`](https://github.com/softistx/alxia/commit/ef80a764b9d88910fdeb816e7244c1298d1ee724) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The roadmap lists trusting a proxy by secret as shipped in 0.15.0.

## 0.15.0

### Minor Changes

- [#265](https://github.com/softistx/alxia/pull/265) [`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `trustProxy({ secret: { header, value } })`: a proxy that proves itself with a header only it knows. The forwarding headers are believed only when `trusted` AND the secret hold (`value` may be a list, for a rotation); a wrong or missing secret is untrusted, and `untrusted: 'refuse'` or `'refuse-all'` decide what that means, which a hop count can now do with a secret. The header name is on the context, `proxySecretHeader(ctx)`, so a proxy can drop it.

## 0.14.3

### Patch Changes

- [#254](https://github.com/softistx/alxia/pull/254) [`7eaef4e`](https://github.com/softistx/alxia/commit/7eaef4ef129b9064a1e9e9ef26be69b97dca0424) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the roadmap lists the npm deprecations of the retired packages as shipped.

## 0.14.2

### Patch Changes

- [#229](https://github.com/softistx/alxia/pull/229) [`5970afd`](https://github.com/softistx/alxia/commit/5970afd4c99bf048297077f1ae7ce36590c18a7e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document `ctx.server`, the `Bun.Server` serving the request: `listen`'s, the one given to `app.fetch(request, server)`, or `undefined` under `app.request` and `app.fetch(request)` alone. Its type doc, the README's context table and the serving guide name what it is for (`publish` to the app's sockets from any route, `timeout` for a long request) and point to `ctx.ip` over `requestIP`; troubleshooting covers `ctx.server` being `undefined` in a test. Nothing changes at runtime or in the types.

- [#231](https://github.com/softistx/alxia/pull/231) [`02421e6`](https://github.com/softistx/alxia/commit/02421e678997db30d65abda5579a361aa5116ab2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The upgrading guide and the roadmap name 0.14.2 and 0.8.0.

## 0.14.1

### Patch Changes

- [#227](https://github.com/softistx/alxia/pull/227) [`12952ed`](https://github.com/softistx/alxia/commit/12952ed6915a9aeb616eca6f7fbf1326bbe995da) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The upgrading guide names 0.14.1 for the `validate({ cookies })` fix.

- [#226](https://github.com/softistx/alxia/pull/226) [`264328d`](https://github.com/softistx/alxia/commit/264328da1f909b8f6320ab8f10fdc9fc174f90ff) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Take, after a `validate({ cookies })` whose output is no `Record<string, string>` (an optional cookie, a coerced one), the shared middlewares that read the cookies as they arrive: one made by `defineMiddleware(fn)` with no context, one typed by `BaseContext`, a guard typed by the keys it requires. They were refused with "`cookies` is in the context with another type than this middleware reads"; a middleware that names a cookies shape of its own is still checked against the schema's output. The guide now says what a middleware reads of its context after `next()`.

## 0.14.0

### Minor Changes

- [#215](https://github.com/softistx/alxia/pull/215) [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163) Thanks [@SteveGT96](https://github.com/SteveGT96)! - An `onStop` hook is given the server that stopped, the one `onStart` was given, or `undefined` on a `stop()` of an app that never listened, which runs the hooks too. A hook forks of one base share can now tell which app stopped and whether it had started, and release a shared resource when the last app serving stops. A hook written as an arrow or a function that takes no argument runs as before. A function passed by reference whose first parameter is optional (`onStop(sql.end)`) no longer compiles; wrap it, `onStop(() => sql.end())`. A hook that takes the server must accept `undefined`.

### Patch Changes

- [#218](https://github.com/softistx/alxia/pull/218) [`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Upgrading names 0.14.0: `onStop` is given the server that stopped (with its one compile break, `onStop(sql.end)`), `@alxia/redis` closes its handle with the last fork serving, and the peers move to `^0.14.0`. The roadmap lists 0.14.0 as shipped.

## 0.13.0

### Minor Changes

- [#210](https://github.com/softistx/alxia/pull/210) [`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Read `X-Forwarded-Port` in `originalUrl(ctx)`, from the same trusted hop as the scheme and the host: `https://api.example.com:8443/…` behind a proxy that sends `X-Forwarded-Host: api.example.com` and `X-Forwarded-Port: 8443`. A port in the host wins, a value that is not digits from 1 to 65535 is ignored, the scheme's default is left out, and `untrusted: 'refuse'` now refuses a request from an untrusted connection that carries the header.

- [#209](https://github.com/softistx/alxia/pull/209) [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Let a handler yield a comment on an event stream: `yield sseComment('connected')` writes `: connected`, one `:` line per line of the text, on a named or an unnamed stream, never checked by its schema. A line break cannot end the comment and start an event. The keep-alive is unchanged.

### Patch Changes

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the upgrading guide's 0.13.0 section covers every change of the release a core user may meet (`sseComment`, `X-Forwarded-Port` and its refusal under `untrusted: 'refuse'`, the peers' move to `^0.13.0`, and what jwt, graphql, proxy, telemetry and create changed alongside), the roadmap versions it, and troubleshooting names the `TypeError` of `sseComment` on a non-string.

## 0.12.0

### Minor Changes

- [#206](https://github.com/softistx/alxia/pull/206) [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Let an app answer the 403 of `trustProxy({ untrusted: 'refuse' | 'refuse-all' })` itself: `trustProxy({ refusal: ({ request, url, ip, refusal }) => new Response('forbidden', { status: 403 }) })`. The default body is unchanged, and a throw or another status ends in the app's 500.

### Patch Changes

- [#208](https://github.com/softistx/alxia/pull/208) [`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document the 0.12.0 release in the upgrading guide, the roadmap and the API table, and spec that a throwing `trustProxy({ refusal })` is the app's 500 problem under `errors: 'problem'`. `trustProxy`'s header readers move to their own file; behaviour is unchanged.

## 0.11.0

### Minor Changes

- [#200](https://github.com/softistx/alxia/pull/200) [`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `app.all(path, options?, ...middlewares, handler)` declares one route for every method at a path, typed as `get`'s — the same middlewares, `validate`, `responds`, options, `defineRoutes` and `Register` — and listed in `app.routes`, the dev route table and the 404 hint as `ALL`. `app.all(path, options?, end)` ends it with a middleware that answers in place of a handler, such as `@alxia/proxy`'s `proxy(url)`: its `Response` is sent, its `next()` answers 404. A route of the path's own method wins over it whatever the order declared, a `HEAD` goes to the path's `GET` first, a socket's upgrade needs a `ws` route, and its path never answers 405. `RouteDefinition['method']` gains `'ALL'`. Every route method now shares one set of forms (`RouteApp<Method, …>`), so an app's methods are typed once: a route's type error names `RouteApp<Method, …>` where it named the method.

### Patch Changes

- [#202](https://github.com/softistx/alxia/pull/202) [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the upgrading guide's 0.11.0 section covers every change of the release a core user may meet — `app.all` and its precedence, `ALL` in `app.routes`, the type-error text `RouteApp<Method, …>`, the peers' move to `^0.11.0`, and what `@alxia/proxy`, `@alxia/telemetry`, `@alxia/openapi`, `@alxia/secure-headers` and `@alxia/create` changed alongside — and the roadmaps' "Next release" headings carry their real versions.

## 0.10.1

### Patch Changes

- [#195](https://github.com/softistx/alxia/pull/195) [`db217ab`](https://github.com/softistx/alxia/commit/db217ab5c3add8956ca168cca2367963b088ca5d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Answer a `trusted` function that throws at the app's error boundary. With `trustProxy({ trusted })` or `forwardedIp({ trusted })`, a function that threw gave Bun's default 500; the throw is now a logged 500 in the app's error format (a problem under `errors: 'problem'`), before any middleware or route runs. An `allow` that throws still refuses.

## 0.10.0

### Minor Changes

- [#192](https://github.com/softistx/alxia/pull/192) [`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Give `ctx.ip` one text per address, and add `trustProxy({ untrusted: 'refuse-all', allow? })`. Every address core reads for `ctx.ip` — the connection's by default, `forwardedIp`'s and `trustProxy`'s from a header or the socket — is canonical: an IPv4-mapped address as IPv4, IPv6 as RFC 5952 writes it (lowercase, no leading zeros, the longest zero run as `::`), brackets and a port dropped, a zone id kept after the address; a `trusted` function is given the same text (one that denies by the mapped form, `a !== '::ffff:…'`, now sees the IPv4 form: rewrite it with `canonicalIp`), `canonical: false` keeps the address as written, a custom `ip` function is read as it returns, and `canonicalIp(address)` gives an app's own values the same form. `untrusted: 'refuse-all'` answers 403, in the app's error format, every request from a connection `trusted` does not name, forwarding headers or not, but for what `allow` lets through — peers by CIDR range, or a `(request, peer) => boolean` such as the probes' paths; an `allow` that throws refuses; with a hop count it is a compile error (`StrictProxyOptions`) and throws, and `listen` throws on an app with a `page()`, which Bun serves past the refusal.

### Patch Changes

- [#194](https://github.com/softistx/alxia/pull/194) [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Upgrading: the 0.10.0 section lists every change of the release, the canonical `ctx.ip`, `untrusted: 'refuse-all'` and `allow`, the peers, `@alxia/rate-limit`'s key and the create release included.

## 0.9.0

### Minor Changes

- [#188](https://github.com/softistx/alxia/pull/188) [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A 405 or a 426 runs the chain in force of the routes at its path before it answers: a guarded group without a prefix, `group(g => g.use(guard).get('/secret', …))`, now refuses `DELETE /secret` with its guard's 401 or 403 and no `Allow`, as a prefixed group already did, instead of a 405 whose `Allow` told the route and its methods. A request the guard lets through gets the 405 and its `Allow`, unchanged. When several groups own methods at one path, each one's chain runs, in the order declared, on its own copy of the context the app's chain built, and the first refusal is the answer. The app's own chain still runs first, once; one group's two routes run its chain once; a route's own middlewares and its `validate` never run there. A 404 runs the app's chain alone, as before, and a preflight `cors()` answers is still answered before any guard. This applies to a group inside a mounted `plugin(app)` too, and the dev 405 `hint` follows the `Allow`.

- [#190](https://github.com/softistx/alxia/pull/190) [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `alxia({ proxy: trustProxy({ trusted, header?, untrusted? }) })` and `originalUrl(ctx)`: the proxies in front of the app, declared once, give `ctx.ip` and the scheme and host the client asked for (`X-Forwarded-Proto` and `X-Forwarded-Host`, or `Forwarded`'s `proto=` and `host=`), read from a trusted connection alone, from what the proxies wrote, and checked (`http` or `https`, a bare `host[:port]`). With `untrusted: 'refuse'`, a request carrying forwarding headers from any other connection is answered 403 in the app's error format; one that carries none, a health probe's, passes. `forwardedIp` keeps working, now over the same reading; the one difference is that a quoted `for=` of `Forwarded` has its `\` escapes undone, as RFC 7239 reads it. Under a hop count, a request whose address entry is missing or malformed has its scheme and host ignored, as its address is.

### Patch Changes

- [#191](https://github.com/softistx/alxia/pull/191) [`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Upgrading: the 0.9.0 section lists every change of the release, the `Forwarded` escape change, `createServer({ proxy })` and the create release included.

## 0.8.0

### Minor Changes

- [#183](https://github.com/softistx/alxia/pull/183) [`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `app.fork()` builds several apps on one base: a copy of the app — its routes, its middlewares and `derive`s in force, its lifecycle hooks, parsers and options — typed as it is, that shares nothing declared next with it. `base.fork().plugin(todos)` and a spec's `base.fork().use(fakeSession).plugin(todos)` no longer collide on the registered base. A method and path declared twice now says when `base.fork()` is the fix, naming the case where the very same route was mounted twice. `fork()` on the app a group's build is given throws: it shares the app's lifecycle hooks.

- [#179](https://github.com/softistx/alxia/pull/179) [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add an `upgrade` socket handler: `app.ws(path, ...middlewares, { upgrade, open, message })` awaits `upgrade(data, headers)` after the route's middlewares and before the `101`. `data` is what `socket.data` will be, `headers` the `101`'s, and a throw answers the upgrade request in the app's error format, with no socket opened. It is not run without a server, nor for a handshake Bun would refuse (not a `GET`, no `Sec-WebSocket-Key`, or a version other than 13): those get the 426 first.

- [#182](https://github.com/softistx/alxia/pull/182) [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `onOperation(ctx, observer)` and `startOperation(ctx, report)`, the operations a socket runs after its upgrade, for the observers around that upgrade: an observer subscribes before `next()`, is called as each operation starts, and is told `'ok'` or `'errors'` once it ends. New types `OperationObserver` and `OperationOutcome`.

### Patch Changes

- [#185](https://github.com/softistx/alxia/pull/185) [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs only: `upgrading.md` gains the 0.6.0 and 0.7.0 sections, its 0.4.0 note on a group's middlewares and unmatched requests no longer contradicts the Middleware guide (a group with a prefix guards the unmatched requests under it; one without adds none), a spec pins that for a group without a prefix and a group in a mounted app, and Routes gains a recipe for a refusal handler scoped to some routes.

- [#186](https://github.com/softistx/alxia/pull/186) [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs only: `upgrading.md` gains the 0.8.0 section (`fork()`, a socket's `upgrade` handler, `onOperation` and `startOperation`, the proxy's WebSocket, the GraphQL 413, the telemetry's upgrade span, the logger's wider `outcome`), and the two entries that were listed under 0.7.0 as not in it move there.

## 0.7.0

### Minor Changes

- [#172](https://github.com/softistx/alxia/pull/172) [`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `reportOperation(ctx, { type, name? })` and `operationOf(ctx)`: an endpoint that runs several operations behind one route tells the observers around it which one, and an observer reads one summary after `next()`, `{ type, name }`, or `type: 'batch'` and every name joined by commas for a batched body. `@alxia/graphql` reports; `@alxia/logger` and `@alxia/telemetry` read, and neither imports the other. A socket's operations are never reported. New types `OperationReport` and `OperationSummary`.

## 0.6.0

### Minor Changes

- [#160](https://github.com/softistx/alxia/pull/160) [`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `forwardedIp({ header?, trusted })`, an `ip` option for an app behind proxies: `alxia({ ip: forwardedIp({ trusted: 1 }) })` reads the client from `X-Forwarded-For`, or from `Forwarded` (RFC 7239) with `header: 'forwarded'`, from the right: `trusted` is a number of hops (the Nth entry from the right) or CIDR ranges, or a function, of the proxies, and a connection from elsewhere is the client whatever it sends. Entries left of the proxies' own, which the client writes, are never read, so a rate limit keyed by `ip` cannot be bypassed with a header. It falls back to the connection's address when the header is missing, a hop count exceeds the entries or the entry chosen is malformed; IPv6, brackets and ports are read. The Serving guide no longer shows `split(',')[0]`, which a client could spoof.

## 0.5.1

### Patch Changes

- [#156](https://github.com/softistx/alxia/pull/156) [`e76294c`](https://github.com/softistx/alxia/commit/e76294c1fcd0f98768de88f3b5a0eb65e7e74e9a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `use(validate(…))`, `use(responds(…))` and `use(compose(…))` holding one say why on the error's first line, on TypeScript 6 and 7 alike: `… is not assignable to parameter of type '"validate() belongs to a route, not to use(): give it among the route's middlewares"'` (`responds()` for a `responds`, both named for a `compose` holding both), where the message stood three lines down, under `Types of property ''~builtin'' are incompatible`. And `use(m1, …, m9)` is one error on the ninth, `"at most 8 middlewares per route: group them with compose(...)"`, as on a route, where it read `No overload matches this call`, the message under the first overload on TypeScript 6 and missing on TypeScript 7.

## 0.5.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Dev comfort. `alxia({ dev })`, on only when `NODE_ENV` is `development` (it fails closed: unset, `staging` or `Production` leave it off), turns on what helps the developer running the app, and costs nothing outside dev: `listen` prints its URL and the route table — each route's method, path, middlewares and handler, sockets, directories, files and pages marked — or tells `listen({ onListen })` instead, in every mode, with a `ListenInfo` (`url`, `routes` as `RouteRow`s, `table`, `dev`); the router's 404 carries a `hint` naming the closest declared route (`did you mean GET /todos/:id?`), never one behind a group's, a prefixed plugin's, a `use(path, …)` or its own middleware, and its 405 the methods allowed; a 500 answers a browser with an HTML page of the error — its name, message, stack with the app's own frames marked, the source around the throw, the method, path and route — under its own nonce Content-Security-Policy, and any other client with a `stack` member (an extension under `errors: 'problem'`). In every mode, a factory given uncalled — `use(cors)`, a route's `logger`, `plugin(health)` — throws where it is declared, `use(): argument 1 looks like a factory (cors): call it, use(cors())`, where it answered every request 500; `markFactory(fn, kind?)` marks one of your own, and TypeScript refuses any, marked or not. `compose(...middlewares)` is one middleware typed for any number of them, spliced into the chain where it stands, and a ninth middleware in a call is one error naming the limit, `at most 8 middlewares per route: group them with compose(...)`. `use(validate({}))` is a compile error again. `isDev(ctx)` says whether the app serving the request is in dev, for a plugin that helps there alone. The warning of a middleware given after routes follows the app's dev switch, `alxia({ dev })` included, rather than `NODE_ENV` alone. `compose(a, b)` whose `b` reads a key `a` adds with another type is one error on the call, `` `user` is in the context with another type than this middleware reads ``, as on a route.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Probes and a graceful shutdown. `app.plugin(health({ checks }))` adds `GET /health`, 200 while the process is up, and `GET /ready`, which runs the checks at once, each within `timeout`, caches the report for `cache` ms and answers 200, or 503 — each check's name, status and duration shown in dev alone by default, `{ status, checks: {} }` otherwise (`details: true` or `false` decides), so a deployed probe tells an anonymous client nothing of what the app depends on — and 503 from the moment the app starts shutting down; a check still running from an earlier probe, past its timeout, is not started again: the probes after it join that run; `isHealthRoute` tells the probes from any other route, which `@alxia/openapi`'s `matchesSpec` leaves out by it. `listen` now handles `SIGINT` and `SIGTERM` (`signals`, `false` to keep them yours): readiness turns 503, new connections are refused, open sockets close with 1001, streams of server-sent events end, the requests in flight finish within `shutdownTimeout` (10 000 ms), the `onStop` hooks run, within `stopTimeout` (5 000 ms, past which the hook still running is named and the shutdown fails), and the process exits 0, or 1 when a hook throws or hangs. `exit: false` shuts the app down and leaves the exit to the process, and alxia does not exit either when the process has another listener of the signal: the host's own cleanup finishes, and exits. `stop()` runs the same shutdown without the exit, and returns the same promise when called again, once it ran included: the `onStop` hooks run once per `listen`; it used to wait for the requests in flight indefinitely. `listen` on an app that already listens throws, `listen(): the app already listens on <url>; stop() it first`, where it left the first server running unreachable. `shutdownSignal(ctx)` ends a long response of your own when the shutdown starts.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - One middleware form. Every form deprecated in 0.4 is removed: the request hooks `onRequest`, `onResponse`, `onError`, `onRefusal`, `around` and `wrap`, the `[hooks]` list of a route, `defineHook` and `defineWrap`; the 0.3 route form `(path, schema, handler)` and a schema in a route's options; `use(plugin)` and `plugin(middleware)`; `Alxia`'s third type parameter, `Shortcuts` — the class is `Alxia<Ctx, Prefix>`; `MiddlewareMark` and `MadeByDefineMiddleware`. `docs/upgrading.md` shows what replaces each.
  
  A middleware is any `(ctx, next)` function: `use(...)`, a route's middlewares, `ws(path, ...)` and `route(operation, ...)` take one written inline, what it passes `next` typed into the middlewares and the handler after it. `defineMiddleware` stays, to share a typed middleware. An error that escapes a route is answered where the route ends: an `HttpError` with its status, anything else with a 500; a middleware answers one itself with a `try`/`catch` around `await next()`, and `refusalOf(error)` reads a refused request. `defineAppMiddleware(fn)` reads the `Register`ed context — the rule `defineRoutes` and `AppContext` follow — for a middleware file that imports no app; `defineMiddleware(fn)` still reads the base context alone, as an inline middleware does, so a middleware the registered base is itself built with needs no type argument, and `defineMiddleware<Requires>()(fn)` names what it reads beyond it. `derive`, `decorate`, `onStart`, `onStop`, `parser`, `settle` and its observers are unchanged.
  
  A middleware that reads what the context in force does not give is one TypeScript error on that middleware, on TypeScript 6 as on 7, naming the key: "`user` is missing from the context: add a middleware that gives it before this one", "`user` is in the context with another type than this middleware reads", "the path parameter `id` is not in this route's path" — instead of "No overload matches this call".

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Problem details, opt in: `alxia({ errors: 'problem' })` answers what alxia answers on its own — an `HttpError` no middleware catches, a refused request's 400 (`issues` an extension), a 413 (`limit`), a 500, the router's 404, 405 (with `Allow`) and 426 — as RFC 9457 problems sent as `application/problem+json`, each with `type`, `title`, `status`, `detail` and `instance`. The default, `errors: 'json'`, keeps today's bodies. `HttpError` takes an options object as its third argument — `type`, `title`, `detail`, `extensions`, `message`, `cause` — a string still being its message. `errorFormat(ctx)` and `problemOf(ctx, init)` answer a middleware's own error in the format of the app serving the request; `Problem`, `ValidationProblem`, `ContentTooLargeProblem` and `ProblemInit` type them. The errors guide gives the `Problem` schema for the OpenAPI document, and the `validationErrors: false` setting a client generated with `@nxgt/openapi-codegen` needs under `errors: 'problem'`.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

## 0.4.1

### Patch Changes

- [#137](https://github.com/softistx/alxia/pull/137) [`f60d8e7`](https://github.com/softistx/alxia/commit/f60d8e7c3d1522bf706314eb1abd7d107c5ed613) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The middleware forms of a route method, `ws`, `route(operation)` and `use` are laid out by one ladder of overloads (`ladder.ts`) from the slots each form names (`forms.ts`), instead of six ladders written out by hand, so they cannot drift apart. The forms, their 8-middleware cap, what each middleware reads and the errors TypeScript 6 and 7 report are unchanged; the exported names (`MiddlewareForms`, `OptionsForms`, `SocketForms`, `SocketOptionsForms`, `OperationForms`, `UseForms`) are kept. `Alxia`'s third parameter, `Shortcuts`, is kept, defaulted to `never`, and documented as deprecated: no handler reads it, only `use`, `derive` and the deprecated `onRefusal` and `bodyLimit` write it, and it goes with the deprecated adapters in the next minor. Internally, the call of a middleware is split from `chain-middleware.ts` by role.

## 0.4.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Fixes to the middleware model:
  
  - A middleware that calls `next()` and returns nothing answers with the rest of the route's response, as Koa and Hono do, rather than a 500 after the handler ran. One that returns its own reply before the `next()` it called settled (`next(); return reply(403)`) has its reply sent once the rest has run, with a warning, and the rest's error is logged instead of left as an unhandled rejection.
  - On a socket route, what a middleware returns after `next()` once the upgrade happened is ignored, and what it throws is logged: an app-wide middleware that wraps every response no longer turns an open socket's upgrade into a 500.
  - The implicit `responds` of `route(operation)` stands just before the handler, after its `validate`, and checks the handler's reply alone: an auth's 401 whose body differs from the operation's is sent as it is, no longer a 500. `responds(operation)` reads an operation's responses; placed among the middlewares, it checks the replies of those after it, as before, and the implicit one is left out.
  - A second `validate` of the cookies checks the request's cookies, not the first one's output: no more spurious 400.
  - A route with no middleware and no schema runs no validation, and the schema of 0.3 validates only its parts: what a middleware of `use` passed `next` — a `body` — reaches the handler.
  - The exported `Middleware` type no longer leaks `any` into a route's context (`MiddlewareResult`'s brand is `Next`), which had turned off the check of what later middlewares require.
  - `validate` and `responds` are marked by `Symbol.for('alxia.builtin')`, so a second copy of `@alxia/core` recognises them, and carry `BuiltinMark` in their type (new export).
  - A list of hooks mixed with middlewares — `app.get(path, [hook], middleware, handler)`, `route(operation, [hook], middleware, handler)` — throws when the route is declared, rather than drop an argument.
  - A middleware whose requirement the route's context does not give is reported on the middleware forms of a route, `ws`, `route(operation)` and `use`, naming the missing key, rather than on the deprecated list of hooks.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The middleware model, reviewed:
  
  - `use(path, guard)` reads the request's path as the router, the static files and React Router read it, and fails closed: each segment decoded (`%2F` splits one), empty segments collapsed, compared without case, a segment that does not decode or a `.`/`..` running the guard. `/%61dmin/panel`, `//admin/x`, `/admin%2Fx` and `/files/PRIVATE/s.txt` no longer pass a guard on `/admin` or `/files/private`.
  - A plugin's own `use(path, guard)` moves under the prefix the plugin is mounted at, in an app's prefix or a group: `alxia({ prefix: '/api' }).plugin(alxia().use('/admin', guard)…)` guards `/api/admin`.
  - A plugin with a prefix of its own (`alxia({ prefix: '/todos' })`, `defineRoutes('/todos')`) keeps its middlewares, `derive`s and `decorate`s under that prefix once mounted, as a group does: its routes and the unmatched requests under it, not the routes after `plugin`, to whose context it adds nothing (`MountedIn`). A plugin without a prefix keeps giving them to the app.
  - A group's middlewares run on an unmatched request under its prefix too: a guarded group answers `/admin/missing` and `DELETE /admin/secret` with its guard, not a 404 or a 405 whose `Allow` lists its methods.
  - `settle(ctx, next())` no longer swallows the error: once the observer returns, the error goes on to the middlewares around it, so a try/catch middleware catches it wherever it stands (`use(janusErrors()).use(i18n).use(session())` answers a janus error), and the response the observers made is sent when none does.
  - The deprecated `plugin(middleware)` keeps its 0.3 meaning: app-wide, on the routes declared before it too, so `.get(…).plugin(secureHeaders())` keeps its headers. Given after routes it warns once in development, as `use(middleware)` given after routes does, naming the routes it does not run on.
  - A middleware that calls `next()` then throws while the rest had already rejected no longer leaves an unhandled rejection, which exited the process.
  - `use`'s middleware form stays the last overload, the one TypeScript 7 prints alone, and a plain `(ctx, next)` function reads `is not assignable to type 'MadeByDefineMiddleware'`. New types `MadeByDefineMiddleware` and `MountedIn`.
  - `app.routes[i].schema` holds the route's options alone: the schemas of `validate` and `responds`, which nothing read, are no longer merged into it.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Middlewares replace the request hooks. `app.use(...middlewares)` wraps the router, Koa- and Hono-style: the app's middlewares run on every request, in declaration order — a 404, a 405, a preflight included — a route's chain being the middlewares declared before it, then its own, then its handler, and a request no route matches running every `use()` middleware of the app, wherever declared, then its 404 or 405 (a `use()` declared after a route runs on unmatched requests, never on that route). A group's middlewares stay with its routes. `use(path, …)` is matched against the request's path, compiled once at declaration: a `/users/:id` route requested as `/users/admin` runs `use('/users/admin', guard)`. Errors are rejections through `next()`: `validate` throws a `ValidationError` (an `HttpError<400>` carrying its `refusal`), a body past its limit a `ContentTooLargeError`, and `refusalOf(error)` reads either, so a middleware before them answers a refusal in its own format. New: `settle(ctx, next())`, the response the client would get, the route's answer to an error included, for a middleware that must see every response; `next.behind(added?)`, the rest run behind a reply sent at once. `onRequest`, `onResponse`, `around`, `wrap`, `onError`, `onRefusal` and `plugin(middleware)` are deprecated adapters, their 0.3 behaviour kept: the global ones run outside every middleware, `onError` and `onRefusal` answer at the route boundary, after every middleware. `derive`, `decorate`, `onStart`, `onStop` and `parser` stay. Breaking: `BaseContext.route` is `string | undefined` (none in a middleware on a request no route matches; a handler's is `string`), and `derive` and `decorate` declared on the app run on unmatched requests too (a deprecated `wrap` still never does). Faster: a route behind three middlewares costs 7 to 12% more than the same three hooks in a list, from 23% after [#131](https://github.com/softistx/alxia/issues/131).

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Plugins get their own method, `app.plugin(plugin)`: an app — a sub-app, the routes of `defineRoutes`, a plugin of `definePlugin` — or a function given the app, such as `cors()`. It checks what the plugin requires of the app (`ProvidedBy`, `RequiredIn`, `Mounted`), mounts its routes behind the app's middlewares and takes up its hooks, as `use(plugin)` did. A function whose result is not an app throws `plugin(): the plugin function returned …, not an app`, and a middleware given to it throws. `use(...)` is for middlewares: its plugin forms stay as `@deprecated` overloads (`PluginForms`) and a runtime adapter, which now throws the same way, so a guard written `(ctx, next) => …` without `defineMiddleware` and given to `use` fails at startup instead of being called once as a plugin and never on a request. In the next minor, `use` will take plain `(ctx, next)` functions and its plugin forms will go. The message of a missing requirement now ends `add the plugin or middleware that gives it first`. New type: `PluginMethod`; `Mounted` and `RequiredIn` move to it, exported as before.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `Register`: an app augments it once with the chain that builds its context, `declare module '@alxia/core' { interface Register { context: typeof base } }`, and a file that imports `@alxia/core` reads that context with no import of the app. `AppContext` is that context (`BaseContext` when nothing is registered), for a service or a resolver. `defineRoutes(prefix?)` is `alxia({ prefix })` typed with it, and carries it as a requirement through every route, `derive` and `use` declared on it, which `plugin(routes)`, `plugin(() => routes)` and a `group` returning it check: `base.plugin(defineRoutes('/todos').get('/', ({ user, reply }) => …))` compiles, `alxia().plugin(todos)` does not. Register the base, not the app that mounts the routes, which would be typed by itself (TS7022); a `context` that is not an app reads as `InvalidRegister`, and two registrations conflict (TS2717). `defineMiddleware(fn)` still reads `BaseContext`; `defineMiddleware<AppContext>()(fn)` requires the registered context where it is given. New types: `Register`, `AppContext`, `RegisteredOf`, `RegisteredBase`, `InvalidRegister`, `RoutesContext`, `RequiringContext`, `RequiredIn`, `Mounted`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - OpenAPI spec first: `Alxia` no longer carries a route table for a client. It is `Alxia<Ctx, Prefix, Shortcuts>` — the `Routes` type parameter, the `~routes` field and `RoutesOf` are gone, with the types that only described a route to a client (`RouteEntryOf`, `RouteInput`, `RouteOutput`, `RouteRecord`, `RouteTable`, `Outcome`, `OutcomeOf`, `SocketEntryOf`, `SocketRecord`, `RefusalOutcome`, `KindOutcome`, `DefaultRefusalOutcome`, `DefaultLimitOutcome`, `IsLimited`, `BehindShortcuts`, `ThreadReplies`, `AppWithSocket`); `AppWithRoute<App>` takes the app alone. A route returns the app unchanged in type; what a handler reads is typed as before. A client is generated from the OpenAPI document, with `@nxgt/openapi-codegen` for example; `@alxia/client` is retired. `route(operation, ...middlewares, handler)` now types a part the operation has no schema for as the middleware before it passed it, as it runs. See the upgrading guide.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `use` takes middlewares: `app.use(auth)` runs a `defineMiddleware` on every route declared after it in the app or group, before the route's own, and types what it passes `next` on those routes, not on the ones before; up to 8 in one call, each reading what the ones before it added. `app.use(path, ...middlewares)` runs them on the requests under `path` alone — `/admin` and under, `/admin/*` under only, `:name` any one segment; those may add nothing to the context, and one that passes `next` an object is a compile error, `Invalid middleware: …`: a group's `use` adds to its subtree's context instead. They run on a socket's upgrade too, and the app's on every request no route matches (see the change that makes them wrap the router). `defineMiddleware` now marks the function it returns, which `use` reads to tell a middleware from a plugin: any other function is still a plugin. `derive` stays, the shorthand for a middleware that only adds. New types: `MiddlewareMark`, `UseForms`, `PluginForms`, `ScopeMiddleware`, `PathMiddleware`, `AddingNothing`, `ScopePathAt`, `AppAfterUse`. A path given to `use` ending in `/` is refused.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `route(operation, ...middlewares, handler)` takes the middlewares of any route, up to 8. The operation's `schema` is read as two of them: a `responds` of its responses, first, which checks every reply with a status it declares, a middleware's included, and a `validate` of its request parts just before the handler, so an `auth` placed before it answers 401 before the body is read. `validate(operation)` validates an operation's request parts; placed among the route's middlewares, it validates there, and the route runs no other (any `validate` of each part by the operation's own schema counts). A body is now read once per request: a second `validate` of it checks what the first read, where it failed with `Body already used`. `route(operation, [hooks], handler)`, the list of 0.3, keeps working, deprecated. New types: `OperationForms`, `OperationApp`, `OperationParts`, `OperationOptions`, `OperationResponds`, `OperationValidate`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - One middleware model: `defineMiddleware`, `validate` and `responds`, given to a route after its path or its options: `app.post(path, { bodyLimit }, auth, validate({ body }), responds({ 201: Post }), handler)`. A middleware is `(ctx, next) => …`: `next(added)` passes `added` on, typed, to what follows and resolves to the response of the rest, so awaiting it wraps them; a reply or a `Response` it returns ends the request. The route threads the context through up to 8 middlewares, and `validate` stands where it is given: an `auth` before it answers 401 before the body is read. `ws(path, options?, ...middlewares, handlers)` takes the same. The forms of 0.3 — a list of hooks, a schema before the handler, `defineHook` and `defineWrap` — keep working, deprecated, as adapters onto the same chain.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs no longer name the `@alxia/openapi` that wrote a document from an app, which is retired: alxia is OpenAPI spec first, and `@alxia/openapi` is now the package that checks an app's routes against the operations generated from the document (`matchesSpec`). `isReactRouterRoute` is documented for `matchesSpec`'s `exclude`. `@alxia/core`'s upgrading guide covers the move.

## 0.3.1

### Patch Changes

- [#106](https://github.com/softistx/alxia/pull/106) [`044186d`](https://github.com/softistx/alxia/commit/044186d0e3b52d8634e67162e7c2c93c983592b0) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A range request on an empty file no longer answers `206` with `Content-Range: bytes 0--1/0`. A suffix range (`bytes=-5`), the only one RFC 9110 calls satisfiable on an empty file, is served whole as a `200`; any other range (`bytes=0-`, `bytes=-0`) is a `416` with `Content-Range: bytes */0`.

- [#108](https://github.com/softistx/alxia/pull/108) [`7a3ca53`](https://github.com/softistx/alxia/commit/7a3ca53fb7369ba2f1c87aa3633a39f61c30457a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The README's new **Getting started** and the getting-started guide point at `bun create @alxia`, which writes a new app from a template.

- [#109](https://github.com/softistx/alxia/pull/109) [`88307ca`](https://github.com/softistx/alxia/commit/88307ca159ed6b7e75b82ea836b6927fdc624879) Thanks [@SteveGT96](https://github.com/SteveGT96)! - internal: alxia.ts split into its method signatures, no API change. `static`, `file`, `page`, `decorate`, `derive`, `wrap`, `bodyLimit`, `onError`, `onRequest`, `onResponse`, `around`, `onStart`, `onStop`, `parser`, `group`, `use`, `request` and `listen` are now readonly properties typed by interfaces of their own, as `get`, `ws` and `onRefusal` already were; the calls, their types, their behaviour and their documentation are unchanged. Exported so an app's type can be named in a declaration file: `StaticMethod`, `FileMethod`, `PageMethod`, `DecorateMethod`, `DeriveMethod`, `WrapMethod`, `BodyLimitMethod`, `ErrorMethod`, `RequestHookMethod`, `ResponseHookMethod`, `AroundMethod`, `StartHookMethod`, `StopHookMethod`, `ParserMethod`, `GroupMethod`, `UseMethod`, `RequestMethod`, `ListenMethod`. A subclass of `Alxia` that overrides one of these as a method no longer compiles: a property cannot be overridden by a method; wrap the app in a function plugin instead.

## 0.3.0

### Minor Changes

- [#97](https://github.com/softistx/alxia/pull/97) [`56ffcb9`](https://github.com/softistx/alxia/commit/56ffcb93a5155568ec002ab6fee332369bac3f30) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Every route hook reads the request's cookies: `cookies` is on `BaseContext`, a `Readonly<Record<string, string>>` parsed from the `Cookie` header on first read, so a `derive`, `wrap`, `onError`, `onRefusal` or guard no longer parses the header itself. A route's `cookies` schema still gives its handler the validated values; its hooks keep reading the cookies as they arrived. `set.cookies` is now typed `ResponseCookies`, Bun's `CookieMap` whose `get` and `has` say in their JSDoc that they read the response's cookies, never the request's: the trap of `set.cookies.get()` returning `null` in a hook.
  
  Two edges to know. A handler's context on a route whose `cookies` schema outputs anything but strings is no longer assignable to `BaseContext` (whose `cookies` are strings): pass a helper typed `(ctx: BaseContext) => …` the fields it reads, or type it `Omit<BaseContext, 'cookies'>`. And a `derive` returning `cookies` now reaches a handler with no `cookies` schema, which it used to see overwritten by the parsed header, and a `cookies` schema validates that map rather than the header.

- [#103](https://github.com/softistx/alxia/pull/103) [`a01ebed`](https://github.com/softistx/alxia/commit/a01ebed5745c5f863193f54bea8172abf51df85b) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A route path written as a literal that the app would refuse when the route is declared no longer compiles: `app.get('/at/10:30', …)` is `Argument of type '"/at/10:30"' is not assignable to parameter of type '"Invalid path: \"/at/10:30\": \":\" may only start a segment, as a parameter"'`, and its params are no longer inferred as `{ 30: string }`. The type reads the rules the `TypeError` enforces on one path — a `:` or `*` inside a segment, a `*` before the end, a parameter name that is not an identifier or is declared twice, a dot segment — on every method that declares a route (`get` and the others, `route`, `ws`, `page`, `file`, `static`), under the app's prefix and the group's. A path typed `string`, or holding a `` `${string}` ``, is left to the runtime check as before. New exports: `PathAt`, `CheckedPath` and `StaticPath`, the check itself.
  
  **Breaking, for a function that forwards a path generic in `P`:** `app.get(path, …)` with `path: P` no longer compiles, since the path cannot be checked until `P` is known. Type the parameter with the check of the method it forwards to — `path: PathAt<'', P>`, or `PathAt<'', P, StaticPath<P>>` for `static` — and the path is checked where the function is called, the route keeping its literal path.

- [#102](https://github.com/softistx/alxia/pull/102) [`c9d43b7`](https://github.com/softistx/alxia/commit/c9d43b78f5ea9137e9ba56621e7ad89095621cff) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `onRefusal(kind, [schema,] hook)`: a hook per refusal kind. `onRefusal('validation', …)` and `onRefusal('body_limit', …)` each answer one kind, read it narrowed (`ValidationRefusal`, `BodyLimitRefusal`), and, given schemas, check and type that kind's replies apart: a route's type, the client and the OpenAPI document see the validation hook's replies where the route validates and the body-limit hook's where it has a `bodyLimit`. A kind with no hook of its own, or whose hook returns nothing, falls back to the general `onRefusal(hook)`, then to the default. `onRefusal(hook)` and `onRefusal(schema, hook)` are unchanged. New exports: `RefusalKind`, `RefusalOfKind`, `RefusalHandlersByKind` (`RouteDefinition['refusalByKind']`), `RefusalMethod` (the type of `onRefusal`, now a property typed as the route methods are), and the marks `RefusingKind`, `KindFallsBack`, `KindRefusalsOf`, `KindOutcome`, `OneKind`. A kind given as a union is a compile error. `@alxia/openapi` documents each kind's statuses on the routes that kind may refuse.

- [#105](https://github.com/softistx/alxia/pull/105) [`f9a0ae7`](https://github.com/softistx/alxia/commit/f9a0ae7de698a63a94bb4aa4dfc2af33303827f2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Hooks on one route: every route method takes a list of hooks after its path — `app.patch('/bookmarks/:id', [canView, loadBookmark, canEdit], schema, handler)`, `app.get(path, [hook], handler)`, `route(operation, [hooks], handler)`, `ws(path, [hooks], schema, handlers)` — run after the hooks in force, in order, then validation, then the handler. `defineHook` and `defineWrap` make them, once, naming what they read with `defineHook<{ user: User; params: { id: string } }>()(hook)`: a route whose context or path does not give it is a compile error. What a hook adds, the hooks after it and the handler read; its replies join that route's type, so the client reads them. The hooks read `params`, `query` and `cookies` as they arrived, never the body. A list holds at most 8 hooks; a route without one costs the compiler nothing more.

### Patch Changes

- [#104](https://github.com/softistx/alxia/pull/104) [`8beb606`](https://github.com/softistx/alxia/commit/8beb606f81aa02bbdd068a674fa13385c4e52183) Thanks [@SteveGT96](https://github.com/SteveGT96)! - docs: a guide to choosing a middleware, and an upgrade page

## 0.2.2

### Patch Changes

- [#90](https://github.com/softistx/alxia/pull/90) [`69c815c`](https://github.com/softistx/alxia/commit/69c815c17ed26067b39ca5c731c48396f4da6377) Thanks [@SteveGT96](https://github.com/SteveGT96)! - internal: alxia.ts split, no API change

## 0.2.1

### Patch Changes

- [#89](https://github.com/softistx/alxia/pull/89) [`5520694`](https://github.com/softistx/alxia/commit/55206940f556a1a553acad33fff4af0e0d1fa1da) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A client that hangs up mid-request is no longer logged with `console.error` and answered 500: nothing is printed, no `onError` hook runs, and `onResponse` hooks see a 499. An error the app throws after the client left is still logged and answered 500.

- [#87](https://github.com/softistx/alxia/pull/87) [`d39d9a8`](https://github.com/softistx/alxia/commit/d39d9a88cc23bae09f28acd04a35778a85c8bd76) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Export `RefusalsOf`, `RefusalOutcome` and `DeclaredRefusal`, so an exported app with an `onRefusal` hook can be named in a declaration file (TS2883).

## 0.2.0

### Minor Changes

- [#84](https://github.com/softistx/alxia/pull/84) [`d0eaf4a`](https://github.com/softistx/alxia/commit/d0eaf4a21354ae86f5ec6959cb06e796e750d086) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `bodyLimit`, a per-route, per-group or app-wide request body size cap. A body over the limit gets a typed 413 `{ error: 'content_too_large', limit }`: a `Content-Length` over it is refused unread, and a streamed body is cut off as soon as it passes the limit. An `onRefusal` hook reads it as `{ kind: 'body_limit', limit }` and may answer it in its own format, so a hook must check `kind` before reading `part` or `issues`. `@alxia/openapi` documents the 413. `HttpError.name` is now typed `string`, so its subclass `ContentTooLargeError` can name itself; test with `instanceof`.

- [#83](https://github.com/softistx/alxia/pull/83) [`26ea5c1`](https://github.com/softistx/alxia/commit/26ea5c1e985ac7fcb819b10fc4d847f7b55f9709) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Named server-sent events: `eventStream({ state: State, ping: Ping })` sends each event with its `event:` line, and `id:` and `retry:` when given; `@alxia/client` reads them as a union discriminated by `event`, and `@alxia/openapi` documents one object per name.

- [#85](https://github.com/softistx/alxia/pull/85) [`eab8ca4`](https://github.com/softistx/alxia/commit/eab8ca4eff8ab407abe3801d15e4f5c6df23a735) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `onRefusal(hook)` answers a request a route's schemas refuse in your own format — an RFC 9457 problem from the new `problem()` helper, sent as `application/problem+json` — typed for the client and documented by `@alxia/openapi`; the default 400 is unchanged.

## 0.1.0

### Minor Changes

- [`d6822f8`](https://github.com/softistx/alxia/commit/d6822f85cfcba85d2a4cffca15a1cf7acc00adce) The first release of alxia: a zero-dependency, type-safe HTTP framework for Bun, its typed client, its OpenAPI document, its Zod and GraphQL Yoga integrations, its plugins, and its adapters to the nxgt suite: telemetry, Redis and janus.
