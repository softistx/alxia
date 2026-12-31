# @softistx/alxia-proxy

> Released as `@alxia/proxy` up to 0.4.18; `@softistx/alxia-proxy` from 0.5.0.

## 0.5.4

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.5.3

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.5.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.5.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.5.0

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

## 0.4.18

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.4.17

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.4.16

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.4.15

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.4.14

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.4.13

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.4.12

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.4.11

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.4.10

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.4.9

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.4.8

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.4.7

### Patch Changes

- [#366](https://github.com/softistx/alxia/pull/366) [`a45c5e1`](https://github.com/softistx/alxia/commit/a45c5e12c4c0eecd6086a2d462871c38e8403b7e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `proxy.ws()` fails over again on Bun 1.4.4: a refused or unresolved connect now goes to the next upstream. Bun 1.4.4 closes every failed WebSocket connect with 1006 and an empty reason, and names a failed connect in the `error` event's `error.code` (`ECONNREFUSED`, `ENOTFOUND`); the proxy reads that code, and still reads the `Failed to connect` reason of earlier Bun versions.

## 0.4.6

### Patch Changes

- [#348](https://github.com/softistx/alxia/pull/348) [`3d46bcd`](https://github.com/softistx/alxia/commit/3d46bcd278e907c34f6b7e2dbf78b6a034a43a9f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A declared `Content-Length` is read as digits only, as `@alxia/core` 0.16.0 reads it: `1e3` or `0x10` on a `Request` built in process is no longer taken as 1000 or 16 and refused unread; it is counted instead.

## 0.4.5

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.4.4

### Patch Changes

- [#265](https://github.com/softistx/alxia/pull/265) [`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Strip the header `trustProxy({ secret })` reads before forwarding a request, so an upstream never receives the proxy secret.
- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.4.3

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.4.2

### Patch Changes

- [#210](https://github.com/softistx/alxia/pull/210) [`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Document that the client's port, read from a trusted proxy's `X-Forwarded-Port` by core's `originalUrl(ctx)`, is part of the `X-Forwarded-Host` sent upstream.

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the roadmap versions the public port sent in `X-Forwarded-Host` as 0.4.2.
- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.4.1

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.4.0

### Minor Changes

- [#203](https://github.com/softistx/alxia/pull/203) [`2ed5000`](https://github.com/softistx/alxia/commit/2ed500025b228000c3c187338987c92718dbdfbc) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Several upstreams behind one proxy. `proxy()`, `proxy.mount()` and `proxy.ws()` take a list of targets where they took one, each checked as a single target is, and send each request to the next, round-robin. A request goes on to another upstream only when the one it tried provably never received it: a refused connection (`ConnectionRefused`, `ECONNREFUSED`) or a host that does not resolve (`ENOTFOUND`, `EAI_AGAIN`), and, for a request with a body, before the upstream read any of it. A reset, a timeout or any answer is never retried. `retries` caps the upstreams one request tries (the number of upstreams − 1 by default, each tried at most once), and `cooldown` (5 000 ms by default) skips an upstream whose connect failed; when every one is cooling down, the one that failed longest ago is tried rather than none. A socket route retries its connect the same way, before the client's `101`. New types: `ProxyTarget`, `ProxyTargets`.

### Patch Changes

- [#205](https://github.com/softistx/alxia/pull/205) [`5c76dd6`](https://github.com/softistx/alxia/commit/5c76dd6f70bd292955ab445543f78bacebed946e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The roadmap names the release that shipped several upstreams: 0.4.0.

## 0.3.0

### Minor Changes

- [#197](https://github.com/softistx/alxia/pull/197) [`0795c96`](https://github.com/softistx/alxia/commit/0795c966499a5fc5b4b35311a6f65811afc9383d) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Send `X-Forwarded-Proto`, `X-Forwarded-Host` and `Forwarded`'s `proto` and `host` from core's `originalUrl(ctx)`: behind `alxia({ proxy: trustProxy(…) })`, the upstream gets the scheme and host the trusted proxy said, so a chain stays truthful. Without `proxy`, nothing changes, and `trustForwarded` keeps its meaning.

- [#201](https://github.com/softistx/alxia/pull/201) [`d3d8306`](https://github.com/softistx/alxia/commit/d3d8306f796d7dd6fdc74484d662142894fa7efa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `proxy.ws` applies backpressure between its two sockets. A client that stops reading pauses the reads of the upstream socket until Bun's `drain` finds it caught up, so the upstream slows down instead of frames piling up in memory. A new `maxBuffered` option (1 MiB by default) caps the bytes queued for either side, the frames queued before the client's socket opens included: a frame for a side past it, or one Bun dropped, closes both with 1013, exported as `OVERLOADED_CLOSE`, rather than buffer without bound.

### Patch Changes

- [#200](https://github.com/softistx/alxia/pull/200) [`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Documents `app.all('/api/*', proxy(url))`, the proxy as one route for every method at its path, with core's new `all`: when to use it rather than `use('/api', proxy(url))`, which shadows the routes declared after it under its path, and what a local path under it answers.

- [#201](https://github.com/softistx/alxia/pull/201) [`d3d8306`](https://github.com/softistx/alxia/commit/d3d8306f796d7dd6fdc74484d662142894fa7efa) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `proxy.ws` no longer loses the frames an upstream sends the moment its socket opens. They could arrive before the relay listened, and were dropped or reordered; they are now held from the upstream's open and relayed first, in order.
- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0

## 0.2.2

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b)]:
  - @alxia/core@0.10.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0

## 0.2.0

### Minor Changes

- [#179](https://github.com/softistx/alxia/pull/179) [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `proxy.ws()` opens the upstream socket before the client is upgraded: the client's `101` names the subprotocol the upstream chose, and an upstream that cannot be reached answers a 502 (a 504 past `timeout`) over HTTP, in the app's error format, instead of a socket closed at once with 1014. A client gone during the connect closes the upstream. `BAD_GATEWAY_CLOSE` is deprecated: nothing sends it any more.

### Patch Changes

- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.1.0

### Minor Changes

- [#169](https://github.com/softistx/alxia/pull/169) [`622182c`](https://github.com/softistx/alxia/commit/622182c5f0a56611e70637f7ca94d068e65c1287) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A reverse proxy for alxia, first release. `app.use('/api', proxy('http://users.internal:8080', { rewrite: '/api' }))` forwards every request it runs on to one upstream fixed at declaration — the method, the headers but the hop-by-hop ones, the body and the response streamed both ways with no buffering, the query string kept — behind the app's middlewares declared before it (auth, rate limit, cache, logger, cors). `app.plugin(proxy.mount('/legacy', 'http://old-app:3000'))` forwards everything under a prefix, stripped, with the upstream's `Location` and cookie `Domain` and `Path` rebased under it. `app.ws('/live/*', proxy.ws('ws://chat.internal:8080'))` relays a socket's frames both ways, close codes included. `X-Forwarded-For` is appended to and `X-Forwarded-Proto` and `-Host` set (`xForwarded`, `trustForwarded`), an RFC 7239 `Forwarded` element on request (`forwarded`), `Host` is the upstream's unless `preserveHost`, and `headers.request` and `headers.response` add, remove or compute headers, their callbacks reading the context the middlewares before the proxy typed. An unreachable upstream is a 502, one with no response headers within `timeout` (30 s) a 504, in the app's error format; a client that leaves aborts the upstream request, a shutdown lets it finish within the drain then aborts it, and ends a proxied stream of server-sent events at once. Nothing a request sends — an absolute URL or `//host` in its path or request line, its `Host` — can change the upstream. No dependency.
