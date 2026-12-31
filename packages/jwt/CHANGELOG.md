# @softistx/alxia-jwt

> Released as `@alxia/jwt` up to 0.8.2; `@softistx/alxia-jwt` from 0.9.0.

## 0.11.2

### Patch Changes

- [#1251](https://github.com/softistx/alxia/pull/1251) [`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The declarations now resolve under `moduleResolution: "nodenext"` with `skipLibCheck: false`: their relative imports carry the `.js` extension, so a consumer no longer gets TS2834, TS2835 or TS2305. They are emitted by Bun (`Bun.build` with `dts: true`), and no declaration maps ship any more.
- Updated dependencies [[`4c0ffc6`](https://github.com/softistx/alxia/commit/4c0ffc6863ab3240c954113073d893300a6e0046)]:
  - @softistx/alxia@0.30.1

## 0.11.1

### Patch Changes

- Updated dependencies [[`99e03f2`](https://github.com/softistx/alxia/commit/99e03f2b8f109f330067e16a22624ed7c4ff80df)]:
  - @softistx/alxia@0.30.0

## 0.11.0

### Minor Changes

- [#1012](https://github.com/softistx/alxia/pull/1012) [`aaf9da8`](https://github.com/softistx/alxia/commit/aaf9da894e6bfcfd6ea44155fda14d5f6952c12a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `bearer()` (and `clavix().bearer()`) now answers `503` with `{ "error": "unavailable", "reason": "keys_unavailable" }` instead of `401` when the issuer's signing keys cannot be fetched, with no `WWW-Authenticate`, so a BFF no longer reads it as an expired session. Invalid and expired tokens still answer `401`. `Bearer`'s reply type gains `Reply<503, UnavailableBody | UnavailableProblem>`; `@softistx/alxia-jwt` exports the new types `UnavailableBody` and `UnavailableProblem`, and `@softistx/alxia-clavix` exports `ClavixUnavailableBody` and `ClavixUnavailableProblem`. Fixes [#1011](https://github.com/softistx/alxia/issues/1011).

## 0.10.2

### Patch Changes

- [#1009](https://github.com/softistx/alxia/pull/1009) [`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Publish the package with public access on npmjs and drop the wording that called it private or restricted.
- Updated dependencies [[`e4186d3`](https://github.com/softistx/alxia/commit/e4186d386a4a30cd5ba32d283f13fafcf1813e31)]:
  - @softistx/alxia@0.29.1

## 0.10.1

### Patch Changes

- Updated dependencies [[`c00b48d`](https://github.com/softistx/alxia/commit/c00b48deec926c30cffc8faf94f604c2843c131e)]:
  - @softistx/alxia@0.29.0

## 0.10.0

### Minor Changes

- [#991](https://github.com/softistx/alxia/pull/991) [`f9c4455`](https://github.com/softistx/alxia/commit/f9c4455edca76ac726af536158ff95ddf8ee7d57) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add `bearer({ extension })`, an extension point for another `Authorization` scheme, a `bound` step run once the token verified (it may refuse, or let the request on and add response headers) and its own `WWW-Authenticate` challenges; `Bearer`, `UnauthorizedBody` and `UnauthorizedProblem` take the extra reasons as a type parameter. Under `profile: 'rfc9068'`, a non-string `cnf.jkt` is now refused as `malformed` instead of passing as an unbound token. Behaviour change, with or without `extension`: an `Authorization` header that names `Bearer` (or an extension scheme) but carries no parsable token is now answered 401 `missing` instead of falling back to the cookie.

## 0.9.0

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

## 0.8.2

### Patch Changes

- Updated dependencies [[`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08), [`8df9e9f`](https://github.com/softistx/alxia/commit/8df9e9f978d118244b40bb9ada63d52fe7248a08)]:
  - @alxia/core@0.27.0

## 0.8.1

### Patch Changes

- Updated dependencies [[`164a808`](https://github.com/softistx/alxia/commit/164a808cd78c29cb538e468e5669e12069808c32)]:
  - @alxia/core@0.26.0

## 0.8.0

### Minor Changes

- [#830](https://github.com/softistx/alxia/pull/830) [`185514a`](https://github.com/softistx/alxia/commit/185514a88807eabdc1c00a05819136221140bb8a) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Add the RFC 9470 step-up challenge: `requireAuthentication(ctx, claims, { acr, maxAge, acrOrder })` and the `bearer({ authentication })` option answer `401` with `WWW-Authenticate: Bearer error="insufficient_user_authentication", acr_values, max_age`, and `checkAuthentication` is the same test as a boolean. `acr`, `amr` and `auth_time` are typed on `JwtClaims`. Fixes [#828](https://github.com/softistx/alxia/issues/828).

## 0.7.4

### Patch Changes

- Updated dependencies [[`0d1b5e4`](https://github.com/softistx/alxia/commit/0d1b5e433109220846156e40b75da10a81ad02f0)]:
  - @alxia/core@0.25.0

## 0.7.3

### Patch Changes

- Updated dependencies [[`a8ac9ab`](https://github.com/softistx/alxia/commit/a8ac9ab7839bd9107b8a00ea32b36455e7840740)]:
  - @alxia/core@0.24.0

## 0.7.2

### Patch Changes

- Updated dependencies [[`4b80c49`](https://github.com/softistx/alxia/commit/4b80c497f267721e3a3643fc88f4f0a4ddf432fd)]:
  - @alxia/core@0.23.0

## 0.7.1

### Patch Changes

- Updated dependencies [[`fa03394`](https://github.com/softistx/alxia/commit/fa03394392e18c77e9d92e9e63fb17253c220487)]:
  - @alxia/core@0.22.0

## 0.7.0

### Minor Changes

- [#709](https://github.com/softistx/alxia/pull/709) [`75bbbe8`](https://github.com/softistx/alxia/commit/75bbbe8b0ca01096ce5838f4dbcc48dbfea1c500) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(jwt): `ready()` on the JWKS verifier answers whether keys are loaded (a set within `cacheMs`, or stale within `staleMs` after a refetch attempt; with none it fetches and reports the outcome), never throwing, so a readiness check can tell a failed fetch from a success where `refresh()` hides it. `refresh()` is unchanged ([#706](https://github.com/softistx/alxia/issues/706))

### Patch Changes

- [#717](https://github.com/softistx/alxia/pull/717) [`0274c29`](https://github.com/softistx/alxia/commit/0274c29f55203c40634e777d1fbf3bfc9687381e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - fix(jwt): `bearer()` sends `WWW-Authenticate: Bearer error="invalid_token"` when a token was given and refused (any `reason` but `missing`, `claims` included), as RFC 6750 section 3.1 asks; a request with no token keeps the bare `Bearer` ([#715](https://github.com/softistx/alxia/issues/715))

## 0.6.0

### Minor Changes

- [#704](https://github.com/softistx/alxia/pull/704) [`510ea40`](https://github.com/softistx/alxia/commit/510ea40bfa2f193d854412d808e470d9be4c514e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - feat(jwt): `createJwt({ jwks | discovery, profile: 'rfc9068' })` accepts RFC 9068 JWT access tokens alone: header `typ` `at+jwt` or `application/at+jwt` in any case (else the new `VerifyResult` reason `type`), and `iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti` required (else `malformed`). `scope`, `roles`, `permissions`, `cnf` and `client_id` are typed on `JwtClaims`. Without `profile` nothing changes ([#672](https://github.com/softistx/alxia/issues/672))

## 0.5.8

### Patch Changes

- Updated dependencies [[`b7e0db3`](https://github.com/softistx/alxia/commit/b7e0db3d67390e5929a0b9ed484f2068e376d4d1)]:
  - @alxia/core@0.21.0

## 0.5.7

### Patch Changes

- Updated dependencies [[`426692d`](https://github.com/softistx/alxia/commit/426692dc4f4bba4360aed8ae8dbad62bbd043ae0)]:
  - @alxia/core@0.20.0

## 0.5.6

### Patch Changes

- Updated dependencies [[`8c40006`](https://github.com/softistx/alxia/commit/8c400066bd0a604c210e13f1a441e3e4ecc44950)]:
  - @alxia/core@0.19.0

## 0.5.5

### Patch Changes

- Updated dependencies [[`abb6526`](https://github.com/softistx/alxia/commit/abb6526bdbcefa0af34b57e53b15eb22f7d87cfd)]:
  - @alxia/core@0.18.0

## 0.5.4

### Patch Changes

- Updated dependencies [[`e4ff32c`](https://github.com/softistx/alxia/commit/e4ff32c1746581a5b52a50a5b6fdfb3e556e2e79)]:
  - @alxia/core@0.17.0

## 0.5.3

### Patch Changes

- Updated dependencies [[`c327cfd`](https://github.com/softistx/alxia/commit/c327cfd802fc87fe6f5405c0531338b3ecff1a61)]:
  - @alxia/core@0.16.0

## 0.5.2

### Patch Changes

- Updated dependencies [[`6d3ab24`](https://github.com/softistx/alxia/commit/6d3ab24f06ab3d0a9c0febfb2e0507f6f1022421)]:
  - @alxia/core@0.15.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`71411e2`](https://github.com/softistx/alxia/commit/71411e26dd0d729bf16e10be6f43b1fa6726f6c8), [`3ed7f8e`](https://github.com/softistx/alxia/commit/3ed7f8e7df3dd3e9d97b38e004ee831055ebe163)]:
  - @alxia/core@0.14.0

## 0.5.0

### Minor Changes

- [#212](https://github.com/softistx/alxia/pull/212) [`d2bf71a`](https://github.com/softistx/alxia/commit/d2bf71ad7f77db441a6cd156adb58e99ef90a64e) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `ES512` (ECDSA on P-521 with SHA-512): `createJwt({ algorithm: 'ES512', privateKey, publicKey })` signs and verifies with a P-521 key pair, and a `jwks` or `discovery` verifier accepts `ES512` tokens by an EC key of `crv: P-521` (and `algorithms: ['ES512']` names it). A key of another curve is refused in both directions — a P-256 key under `ES512`, a P-521 key under `ES256` — at `createJwt` for a key pair (`createJwt: ES512 needs an ECDSA P-521 key; the publicKey is ECDSA P-256`) and as `algorithm` from a key set; a JWK whose `x` or `y` is not 66 bytes is refused as `key`. Every ECDSA signature must now be the JWS `r‖s` of its curve — 64, 96 or 132 bytes for `ES256`, `ES384`, `ES512` — and any other length, a DER signature included, is refused as `signature` before Web Crypto reads it. A signature must also be spelled in its one canonical base64url, so a token cannot be respelled with a dropped trailing character or unused bits (`malformed`), and an EC key whose `crv` names an inherited member such as `constructor` is refused as `key` by an own-property lookup.

### Patch Changes

- [#214](https://github.com/softistx/alxia/pull/214) [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Docs: the tokens guide names the refusal of a signature not in its one canonical base64url spelling, the troubleshooting `key` entry names an EC key of an unknown `crv`, and the roadmap versions ES512 as 0.5.0.
- Updated dependencies [[`5d7438a`](https://github.com/softistx/alxia/commit/5d7438afa0909630611d3f0661bd012834760fb6), [`9de1c30`](https://github.com/softistx/alxia/commit/9de1c30e0ba8ab4cb20d38a5f5a14293726e9468), [`b4195c0`](https://github.com/softistx/alxia/commit/b4195c0518ce2c5c8c68181e5cb3de67890c2ae8)]:
  - @alxia/core@0.13.0

## 0.4.6

### Patch Changes

- Updated dependencies [[`4eac9ea`](https://github.com/softistx/alxia/commit/4eac9ea56b3ad3eb50a5cec27128ae3fce7c65ff), [`d462fd7`](https://github.com/softistx/alxia/commit/d462fd7bf5ddf4fd4601a5e146fa267d5df74297)]:
  - @alxia/core@0.12.0

## 0.4.5

### Patch Changes

- Updated dependencies [[`79fbd81`](https://github.com/softistx/alxia/commit/79fbd81a9e1d9e72cbd9d733085fbc8d73d3ed72), [`c7c994a`](https://github.com/softistx/alxia/commit/c7c994a48eeaa4b069bc81e0eeb73aa7217dd12e)]:
  - @alxia/core@0.11.0

## 0.4.4

### Patch Changes

- Updated dependencies [[`3385725`](https://github.com/softistx/alxia/commit/33857253e8a67fc33f39884d58bdd55377ae2915), [`da95f24`](https://github.com/softistx/alxia/commit/da95f24391b942db81c082c253aeeaa5fcade07b)]:
  - @alxia/core@0.10.0

## 0.4.3

### Patch Changes

- Updated dependencies [[`86af86e`](https://github.com/softistx/alxia/commit/86af86e9c73dbc5084a468113de1ec98207cfdf0), [`17d28fe`](https://github.com/softistx/alxia/commit/17d28fe08a73e4c549f04b98411364ff5c6715f5), [`bc2573c`](https://github.com/softistx/alxia/commit/bc2573c7eb045fcfd954fa5457a340abefc32579)]:
  - @alxia/core@0.9.0

## 0.4.2

### Patch Changes

- Updated dependencies [[`89aa1df`](https://github.com/softistx/alxia/commit/89aa1df408840165fca6eb189aabedc3fee498ba), [`4a6df2b`](https://github.com/softistx/alxia/commit/4a6df2b1cfc4bf87c4f5b38a856c3157acf1e42f), [`e536262`](https://github.com/softistx/alxia/commit/e5362622a260faa3320bc1cdbd456bae07565953), [`d256d6a`](https://github.com/softistx/alxia/commit/d256d6a169bb9a532014814c3aea888fd592c762), [`9ab4a7f`](https://github.com/softistx/alxia/commit/9ab4a7fd3a62545b15f788e3c6da51ac73de2705)]:
  - @alxia/core@0.8.0

## 0.4.1

### Patch Changes

- [#173](https://github.com/softistx/alxia/pull/173) [`4d18c3a`](https://github.com/softistx/alxia/commit/4d18c3a006c3fb063c057801d54372885a7663c2) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Security fix, upgrading is recommended: a key set holding an Ed25519 key of small order (the identity point, the all-zero point, or any other point of libsodium's `has_small_order` list) could be used to forge tokens, since under such a key a signature anyone can make verifies. A `jwks` or `discovery` verifier now refuses those keys, and any Ed25519 key that is not exactly 32 bytes, as `key`. Also: an RSA modulus is counted in bits from its first set bit (2048 to 8192), a key's `n`, `e`, `x` and `y` must be strict, unpadded base64url (and an EC key's coordinates its curve's size), a `key_ops` that is not an array no longer matches (nor answers a 500), the key cache's lifetimes and refetch limit run on a monotonic clock, and a verifier by a secret or a key pair refuses a header with `crit` as `malformed`, as the `jwks` one already did. The test fixtures no longer ship in the tarball.
- Updated dependencies [[`28cdcfe`](https://github.com/softistx/alxia/commit/28cdcfe800ca90cfadacf48662fac0fc99b4f63b)]:
  - @alxia/core@0.7.0

## 0.4.0

### Minor Changes

- [#163](https://github.com/softistx/alxia/pull/163) [`04fbb74`](https://github.com/softistx/alxia/commit/04fbb7479b97e641fc8d43321e2c6b2c1971e468) Thanks [@SteveGT96](https://github.com/SteveGT96)! - Verify the tokens of an identity provider by its published keys: `createJwt({ jwks })`, or `createJwt({ discovery })` to read `jwks_uri` from the issuer's OpenID configuration, for Keycloak, Auth0, Ory or Cognito. The key is found by the token's `kid` and verified with Web Crypto (`RS256/384/512`, `PS256/384/512`, `ES256/384`, `EdDSA`), with no dependency. The set is cached by `Cache-Control: max-age` or `cacheMs`, refetched once on an unknown `kid` and never more often than `refetchMs`, and used for `staleMs` past its lifetime while the issuer is down; with nothing cached the guard fails closed. `alg: none`, every `HS*` token and an algorithm the key's type does not allow are refused, so a public key cannot be used as a secret. A new `JwksJwt` and `Verifier` (what `bearer` takes), and the reasons `key` and `keys_unavailable`. HS and key-pair behaviour is unchanged.

## 0.3.1

### Patch Changes

- Updated dependencies [[`137c5c8`](https://github.com/softistx/alxia/commit/137c5c8b618b961674c63a6242568e6b800939ab)]:
  - @alxia/core@0.6.0

## 0.3.0

### Minor Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - `bearer()`'s 401 follows `@alxia/core`'s `alxia({ errors: 'problem' })`: an RFC 9457 problem sent as `application/problem+json`, `reason` and `issues` its extensions, the `WWW-Authenticate` challenge kept, typed `UnauthorizedProblem`. The `Bearer` type's 401 is `UnauthorizedBody | UnauthorizedProblem`; the default body is unchanged.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core` 0.5: the middleware's exported type is a plain `(ctx, next)` function, without `MiddlewareMark`, and `app.plugin(x())`, deprecated in 0.4, is gone: give the middleware to `use(...)`. The docs show the single form, and an error is answered by a `try`/`catch` middleware where they showed `onError`.

### Patch Changes

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs are organised around tasks. Each README and docs index links the new "Start in 5 minutes" and the recipes of the repository (authentication, a spec-first CRUD, a GraphQL API, file uploads, SSE and WebSockets, testing, errors, health and shutdown, caching and rate limiting, deploying), whose code is type-checked. `@alxia/core`'s README names the four templates of `bun create @alxia`. `@alxia/redis`'s roadmap gains its 0.2.0 entry and says which release removed `app.plugin(idempotency(…))`, and its troubleshooting entry for a handle that wires nothing carries `@nxgt/redis` 0.5's whole message. The tables of contents of the `@alxia/env` and `@alxia/janus` troubleshooting pages link the right headings.

- [#151](https://github.com/softistx/alxia/pull/151) [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787) Thanks [@SteveGT96](https://github.com/SteveGT96)! - For `@alxia/core`'s dev comfort: `bearer` is marked with `markFactory`, so given uncalled it throws where it is declared, naming itself, rather than answering each request 500; the middleware it makes is a named function, which the dev route table shows.
- Updated dependencies [[`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787), [`815211b`](https://github.com/softistx/alxia/commit/815211bb38525dd5d0f97265c1f1ebe14b5a3787)]:
  - @alxia/core@0.5.0

## 0.2.0

### Minor Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The plugins that installed request hooks are middlewares, under the same factory names: `app.use(logger())`, `app.use(telemetry(…))`, `app.use(compress())`, `app.use(cors())`, `app.use(secureHeaders(…))`, `app.use(rateLimit(…))`, `app.use(cache(…))`, `app.use(idempotency(client, …))`, `app.use(contextStorage())`, `app.use(language(…))`, `app.use(createI18n(…))`, `app.use(bearer(…))`, and janus's `session()`, `permission()` and `janusErrors()`. `app.plugin(x())` keeps working, deprecated. Given to `use` first, the observers — logger, telemetry, secure-headers, cors, compress — see every response, a 404, an `onError` reply and a 500 included; cors answers a preflight to any path. A guard on the app (`bearer`, a required `session`, `rateLimit`) runs on a request no route matches too, before its 404. `janusErrors()` is a try/catch around what follows it: give it to `use` before `session()`. `idempotency` and `cache` let a request no route matches through, never kept. New types: `LoggerContext`, `TelemetryContext`, `SecureHeaders`, `RateLimit`, `CacheMiddleware`, `Bearer`, `JanusErrors`, `SessionMiddleware`.

### Patch Changes

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The examples are written in `@alxia/core`'s middleware model: a route's body or query is validated by `validate({ … })` and its replies by `responds({ … })`, among its middlewares, in place of a schema before the handler.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs no longer use `@alxia/client`, which is retired: alxia is OpenAPI spec first, and a typed client is generated from the API's OpenAPI document. The examples call the app with `app.request()`.

- [#134](https://github.com/softistx/alxia/pull/134) [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The docs and examples mount each plugin app with `@alxia/core`'s new `app.plugin(…)` — `base.plugin(todoRoutes)`, `app.plugin(redis(client))` — `use(…)` being for middlewares, its plugin forms deprecated. `@alxia/i18n` mounts its language plugin the same way inside, and `@alxia/context-storage`'s factory, given uncalled, now says `contextStorage is a factory: use(contextStorage()), not use(contextStorage)`. `@alxia/openapi`'s guides say where `route(operation)` checks replies: the handler's, just before it, a middleware's reply sent as it is, unless `responds(operation)` stands among the middlewares.
- Updated dependencies [[`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd), [`c503098`](https://github.com/softistx/alxia/commit/c503098a652439d816a56f2d731b61015d8237bd)]:
  - @alxia/core@0.4.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`56ffcb9`](https://github.com/softistx/alxia/commit/56ffcb93a5155568ec002ab6fee332369bac3f30), [`a01ebed`](https://github.com/softistx/alxia/commit/a01ebed5745c5f863193f54bea8172abf51df85b), [`c9d43b7`](https://github.com/softistx/alxia/commit/c9d43b78f5ea9137e9ba56621e7ad89095621cff), [`f9a0ae7`](https://github.com/softistx/alxia/commit/f9a0ae7de698a63a94bb4aa4dfc2af33303827f2), [`8beb606`](https://github.com/softistx/alxia/commit/8beb606f81aa02bbdd068a674fa13385c4e52183)]:
  - @alxia/core@0.3.0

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
