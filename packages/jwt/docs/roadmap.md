# Roadmap

What `@softistx/alxia-jwt` gives an app, and what is coming. This page is a
direction, not a commitment: the version something shipped in is the only
number on it. Every release, with each change it made, is in
[`CHANGELOG.md`](https://github.com/softistx/alxia/blob/develop/packages/jwt/CHANGELOG.md).

## Now

- **Moving to the `@softistx` scope.** The package is now `@softistx/alxia-jwt` (it was `@alxia/jwt`). Same code and API; replace the dependency and the imports ([migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md)). The old name is deprecated.

## Next

Nothing scheduled yet.

## Later

Nothing scheduled yet.

## Not planned

- **A runtime dependency.** `@softistx/alxia-jwt` signs and verifies with the
  platform's own Web Crypto, and installs nothing beside itself and its
  `@softistx/alxia` peer: adding it to an app adds no JWT or crypto library to
  audit or update.

## Shipped

### Unreleased

- **`bearer({ extension })`.** Another `Authorization` scheme, a step run once the token verified and its own challenges, so a package can bind tokens to more than their signature ([guide](guide/bearer-guard.md#extending-the-guard-another-scheme)).
- **`keys_unavailable` is a 503.** `bearer()` answers `503 { error: 'unavailable' }` instead of a 401 when the issuer's keys cannot be fetched, so a BFF does not read it as an expired session ([guide](guide/bearer-guard.md#the-503-the-issuers-keys-are-unavailable)).
- **A malformed `cnf.jkt` fails closed.** Under `profile: 'rfc9068'`, a non-string `cnf.jkt` is `malformed`.

### 0.8.0

- **Step-up authentication (RFC 9470).** `requireAuthentication` and
  `bearer({ authentication })` answer `401 insufficient_user_authentication`
  with `acr_values` and `max_age`; `acr`, `amr` and `auth_time` are typed
  on the claims ([guide](guide/bearer-guard.md#step-up-authentication-rfc-9470)).

### 0.7.0

- **Readiness.** `jwt.ready()` on a JWKS verifier answers whether keys are
  loaded (cached and within `staleMs`, fetching when none), never throwing:
  a readiness probe can tell a failed fetch from a success
  ([guide](guide/jwks.md#fetching-and-caching)).

### 0.6.0

- **RFC 9068 access tokens.** `createJwt({ jwks | discovery, profile: 'rfc9068' })`
  accepts JWT access tokens alone: header `typ` `at+jwt` or
  `application/at+jwt` in any case (an id token's `JWT` or none is refused as
  `type`), and `iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti` present
  (else `malformed`). `scope`, `roles`, `permissions`, `cnf` and `client_id`
  are typed on the claims ([guide](guide/jwks.md#rfc-9068-access-tokens)).
  DPoP proof checking is not part of it.

### 0.5.0

- **`ES512`.** ECDSA on P-521 with SHA-512, to sign and verify with a key
  pair and to verify from a JWKS (an EC key of `crv: P-521`). A key of
  another curve is refused both ways — a P-256 key under `ES512`, a P-521
  one under `ES256` — a JWK whose `x` or `y` is not 66 bytes is refused as
  `key`, and an ECDSA signature that is not its curve's `r‖s` (132 bytes
  for `ES512`; 64 and 96 for `ES256` and `ES384`), DER included, as
  `signature` ([guide](guide/algorithms-and-keys.md#ecdsa-signatures)). A
  signature must also be in its one canonical base64url spelling, and a
  `crv` that is no own curve is refused as `key`.
- **Tokens from an identity provider.** `createJwt({ jwks })` and
  `createJwt({ discovery })` verify the tokens of Keycloak, Auth0, Ory or
  Cognito by the keys they publish: found by `kid`, cached by
  `Cache-Control` or `cacheMs`, refetched once on an unknown `kid` (never
  more often than `refetchMs`), kept through an outage for `staleMs`, failing
  closed otherwise. `RS*`, `PS*`, `ES256`, `ES384`, `ES512` and `EdDSA`; `alg: none`,
  `HS*` and an algorithm the key's type does not allow are refused
  ([guide](guide/jwks.md)).

### 0.3.0

- **`bearer` as a middleware.** `app.use(bearer({ jwt }))` is the form;
  `app.plugin(bearer(…))`, deprecated in 0.4, was removed in 0.5. Given to the app, the guard
  also refuses a request no route matches, before its 404, and `Bearer<Schema>`
  names what `bearer()` returns.
- **The 401 as a problem.** On an app with `@alxia/core`'s
  `alxia({ errors: 'problem' })`, `bearer()` answers an RFC 9457 problem,
  `reason` and `issues` its extensions and the challenge kept
  (`UnauthorizedProblem`); the default stays `{ error: 'unauthorized' }`
  ([guide](guide/bearer-guard.md#as-a-problem)).

### 0.1.0

- **Tokens on Web Crypto.** `createJwt` signs and verifies JSON Web Tokens
  with a secret of at least 32 bytes (`HS256`, `HS384`, `HS512`) or a key
  pair (`ES256`, `ES384`, `RS256`, `RS384`, `RS512`, `EdDSA`). A service
  that only verifies holds the public key alone, and cannot sign. A key
  that does not fit the algorithm — another family, curve or hash, the
  wrong type, a missing usage — is refused by `createJwt`, so the app fails
  at startup instead of signing tokens other libraries refuse.
- **Verification that cannot be talked out of its checks.** The algorithm
  comes from the options, never from the token, so `alg: none` and
  algorithm confusion are refused. `verify` checks the signature, `exp` and
  `nbf` with a clock tolerance, the issuer and the audience, and resolves
  to the claims or to the reason it refused — it never throws, whatever the
  token holds.
- **Lifetimes, issuer and audience set for you.** `sign` adds `iat`, and
  `exp`, `iss` and `aud` from the options, with a per-token `expiresIn`;
  claims you pass override them.
- **A typed bearer guard.** `bearer` makes every route declared after it
  require a token, from `Authorization: Bearer` or a named cookie, and reads
  its claims — checked by any Standard Schema — as a typed `user`; a
  refused claim's issue names where the token was read, `headers` or
  `cookies`.
  Otherwise it answers a `401` with `WWW-Authenticate: Bearer` (`error="invalid_token"` for a refused
  token) and a body
  naming the reason.
