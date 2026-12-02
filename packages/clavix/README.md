# @softistx/alxia-clavix

> Moved from `@alxia/clavix`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

Verify the access tokens Clavix (an OpenID Connect identity provider) issues in an
[alxia](https://www.npmjs.com/package/@softistx/alxia) API: a multi-tenant issuer allow-list on the
RFC 9068 profile of `@softistx/alxia-jwt`. A token is checked with the keys of its own issuer, but only an
issuer you allow is ever fetched from. Routes read a typed principal (`subject`, `tenant`, `scopes`, …)
and guard themselves with `requireScope`.

```sh
bun add @softistx/alxia-clavix @softistx/alxia-jwt @softistx/alxia
bun add -d typescript
```

## Example

```ts
import { alxia, health } from '@softistx/alxia';
import { clavix, requireScope } from '@softistx/alxia-clavix';

const auth = clavix({
	domain: 'clavix.example.com', // https://<tenant>.clavix.example.com is allowed
	audience: 'https://api.example.com',
	warm: ['https://acme.clavix.example.com'], // /ready waits for these issuers' keys
});

alxia()
	.plugin(health({ checks: { clavix: auth.ready } }))
	.use(auth.bearer())
	.get('/invoices', requireScope('invoices:read'), ({ user, reply }) =>
		reply(200, { tenant: user.tenant, subject: user.subject }),
	)
	.listen(3000);
```

A request without a valid token is a 401 `{ error: 'unauthorized', reason }`; a token without the
scope is a 403 `{ error: 'forbidden', reason: 'insufficient_scope', scope }` with a
`WWW-Authenticate` challenge.

## Issuers and tenants

An issuer is allowed when it is listed (byte for byte) or is exactly `https://<one label>.<domain>`
(lowercase ASCII, no port, path, trailing slash or dot). The label is the tenant. Keep `domain` dedicated to Clavix tenants (no other host under it: it would be trusted). A custom domain
goes in `issuers`, as a list or as `{ issuer: tenant }` to name its tenant.

```ts
import { clavix } from '@softistx/alxia-clavix';

clavix({
	domain: 'clavix.example.com',
	issuers: { 'https://login.customer.example.org': 'customer' },
	audience: 'https://api.example.com',
});
```

## DPoP

Tokens bound to a client key (`cnf.jkt`, RFC 9449) are checked per call when `dpop` is given: the
`DPoP` scheme, the proof (`typ`, ES256 or EdDSA, `htm`, `htu`, `iat`, single-use `jti`, `ath`, key
thumbprint equal to `cnf.jkt`) and an optional `DPoP-Nonce`. A bound token sent as `Bearer` (or in the
cookie) is refused.

**Behaviour change:** a token with `cnf.jkt` used to pass as a bearer token and is now a 401
`dpop_required`. Clients of such tokens must send `Authorization: DPoP <token>` and a `DPoP` proof
header, and the app must add `dpop` to `clavix()`; tokens without `cnf.jkt` need nothing. With `dpop`,
the `WWW-Authenticate` of a request with no token becomes `Bearer, DPoP algs="ES256 EdDSA"`.

```ts
import { connectRedis } from '@softistx/redis';
import { clavix, hmacDpopNonce } from '@softistx/alxia-clavix';
import { redisDpopReplayStore } from '@softistx/alxia-redis';

const connection = await connectRedis(Bun.env['REDIS_URL']!);

clavix({
	domain: 'clavix.example.com',
	audience: 'https://api.example.com',
	dpop: {
		origin: 'https://api.example.com', // the public origin, behind a proxy too
		replay: redisDpopReplayStore(connection.client, { name: 'dpop' }), // shared by every instance
		nonce: hmacDpopNonce({ secret: Bun.env['DPOP_NONCE_SECRET']! }), // optional
	},
});
```

Behind a proxy that strips a path prefix, give `base: 'https://api.example.com/api/v1'` instead of `origin`.

`memoryDpopReplayStore()` is the replay store for tests and one instance only. No peer on
`@softistx/alxia-redis` is needed: its store is typed by shape.

See [Security notes](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/security.md#dpop).

## API

| Export | What it is |
| --- | --- |
| `clavix(options)` | a `ClavixVerifier`: a `Verifier` (`verify(token)`) with `bearer`, `ready` and `tenantOf` |
| `options.domain` | the deployment's domain; `https://<tenant>.<domain>` is allowed. Give `domain`, `issuers`, or both |
| `options.issuers` | `string[]` or `Record<issuer, tenant>`: issuers allowed beside the pattern, compared byte for byte. `https`, or `http` on localhost |
| `options.audience` | required: the API's identifier, which a token's `aud` must contain |
| `options.maxIssuers` | verified issuers whose keys are kept at once, the least recently used dropped past it (default 100) |
| `options.probation` | issuers not yet verified, kept in a cache of their own and promoted after one verified token (default `min(maxIssuers, 16)`) |
| `options.warm` | issuers whose keys `ready` waits for; each must be allowed; pinned, never evicted, not counted in `maxIssuers` |
| `cacheMs`, `staleMs`, `refetchMs`, `timeoutMs`, `clockTolerance`, `algorithms` | passed to `createJwt`; defaults as in [`@softistx/alxia-jwt`](https://github.com/softistx/alxia/blob/develop/packages/jwt/docs/guide/jwks.md); nothing else reaches it |
| `options.dpop` | `{ origin or base, replay, algorithms?, maxAgeSec?, clockSkewSec?, nonce? }`: verifies DPoP proofs and accepts the `DPoP` scheme; without it a token with `cnf.jkt` is refused |
| `hmacDpopNonce({ secret, ttlMs? })`, `memoryDpopReplayStore({ maxEntries? })`, `jwkThumbprint(jwk)` | a stateless server nonce; an in-process replay store (tests, one instance, bounded); the RFC 7638 thumbprint. The shared replay store is `redisDpopReplayStore` in `@softistx/alxia-redis` |
| `auth.socket({ authorization?, proof?, onAuthenticated? })` | `{ authenticate, plugin }`: a graxia plugin for `@softistx/alxia-graphql`'s `plugins` that verifies a Bearer or DPoP token at graphql-ws `connection_init` (close 4401 refused, 4403 expired or closed by `close()`). See [WebSocket](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/security.md#websocket-graphql-ws) |
| `auth.bearer({ cookie? })` | the guard: routes after it read a `ClavixPrincipal` as `user`; a malformed token is a 401 `malformed`, and `claims` only means the issuer has no tenant |
| `auth.ready()` | `Promise<boolean>`, never throws: `true` once every `warm` issuer's keys are loaded (always `true` with none) |
| `auth.tenantOf(issuer)` | the tenant of an allowed issuer; `undefined` if refused or listed without a tenant |
| `requireScope(...scopes)` | a guard after `bearer()`: every scope required, else a 403 `insufficient_scope` |
| `ClavixPrincipal` | `subject`, `tenant`, `issuer`, `clientId`, `scopes`, `roles`, `claims` |
| `ClavixOptions`, `ClavixVerifier`, `DpopOptions`, `DpopReplayStore`, `DpopNonce`, `DpopReason`, `ClavixSocket`, `ClavixSocketOptions`, `ClavixSocketPlugin`, `ClavixSocketInput`, `ClavixSocketResult`, `ClavixSocketReason`, `ClavixConnection`, `SOCKET_UNAUTHORIZED`, `SOCKET_FORBIDDEN`, `ClavixGuard`, `RequireScope`, `InsufficientScopeBody`, `InsufficientScopeProblem` | the types |

Why a token is refused (`verify` result or the 401 `reason`): `malformed` (not a JWT, no readable
`iss`, a required RFC 9068 claim missing or empty, or a `scope`, `roles`, `permissions` or `cnf` of the wrong shape), `issuer` (not allowed; nothing is fetched),
`audience`, `type` (header `typ` is not `at+jwt`), `signature`, `algorithm`, `expired`,
`not_yet_valid`, `key`, `keys_unavailable`, and from the guard `missing`, `claims` and the DPoP ones (`dpop_required`, `dpop_unsupported`, `dpop_malformed`, `dpop_unbound`, `dpop_proof_*`, `dpop_nonce`: see [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/troubleshooting.md)).

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/README.md): issuers and tenants, the principal and scopes, readiness and warm-up, security notes.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/troubleshooting.md): an error message, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/roadmap.md): what is coming, and what is not planned.
- [Authenticate requests](https://github.com/softistx/alxia/blob/develop/docs/recipes/authentication.md): the recipe for bearer tokens in general.
