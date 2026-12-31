# @softistx/alxia-clavix

> Moved from `@alxia/clavix`: see the [migration guide](https://github.com/softistx/alxia/blob/develop/packages/core/docs/guide/migrating-from-alxia-scope.md).

Verify the access tokens Clavix (an OpenID Connect identity provider) issues in an
[alxia](https://www.npmjs.com/package/@softistx/alxia) API: a multi-tenant issuer allow-list on the
RFC 9068 profile of `@softistx/alxia-jwt`. A token is checked with the keys of its own issuer, but only an
issuer you allow is ever fetched from. Routes read a typed principal (`subject`, `tenant`, `scopes`, …)
and guard themselves with `requireScope`.

```sh
bun add @softistx/alxia-clavix @softistx/alxia-jwt @softistx/alxia
bun add @softistx/janus-webhooks # only for /webhooks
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

A request without a valid token is a 401 `{ error: 'unauthorized', reason }` (a 503 `{ error: 'unavailable', reason: 'keys_unavailable' }` when the issuer's keys cannot be fetched); a token without the
scope is a 403 `{ error: 'forbidden', reason: 'insufficient_scope', scope }` with a
`WWW-Authenticate` challenge.

## An API on Clavix in a few lines

`clavixEnv()` reads the `CLAVIX_*` variables at start-up and refuses each wrong one by name (`zod` is an optional peer, needed by the `/env` subpath only); `clavixResource({ viewerOf })` wires the verifier, the DPoP replay store and a `viewer` middleware, and the app writes only `viewerOf(principal)`.

```ts
import { alxia } from '@softistx/alxia';
import { clavixResource } from '@softistx/alxia-clavix';
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { redisDpopReplayStore } from '@softistx/alxia-redis';
import { connectRedis } from '@softistx/redis';

const redis = await connectRedis(Bun.env['REDIS_URL']!);
const settings = clavixEnv({ resource: true }); // throws a ClavixEnvError naming every refused variable

const resource = clavixResource({
	issuer: settings.issuer,
	audience: settings.audience,
	origin: settings.origin,
	replay: redisDpopReplayStore(redis.client, { name: 'dpop' }),
	viewerOf: async (principal) => ({ id: principal.subject, tenant: principal.tenant }),
});

alxia()
	.use(resource.viewer) // routes read `viewer`: 401 refused, 403 scope, 503 issuer or store down
	.get('/me', ({ viewer, reply }) => reply(200, { viewer }));
```

See [Wiring an API to Clavix](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/wiring-an-api.md).

## Webhooks and machine users

`@softistx/alxia-clavix/webhooks` receives Clavix's user events (`user.deleted`, `user.disabled`, `user.enabled`, `user.emailChanged`, `user.profileUpdated`, `user.avatarChanged`, `user.avatarRemoved`) as [Standard Webhooks](https://www.standardwebhooks.com/): signature, repeats dropped, a handler per event. `resolve` answers `null` for a `sub` that is only a linked identity, so the event is skipped (or handed to `unlinked`, which removes the link). Pass an `order` store and a status event that arrives after a newer one, or after the user's deletion, is skipped too (see [Order](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/receiving-webhooks.md#order)); the answers, 503 included, are in [What the receiver answers](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/receiving-webhooks.md#what-the-receiver-answers). It needs the optional peer `@softistx/janus-webhooks`.

```sh
bun add @softistx/alxia-clavix @softistx/janus-webhooks
```

```ts
import { alxia } from '@softistx/alxia';
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixWebhookRoute, clavixWebhooks, memoryDedupeStore } from '@softistx/alxia-clavix/webhooks';

declare function findUserByClavixSub(sub: string): Promise<{ id: string } | undefined>; // your own lookup
declare function revokeSessions(userId: string): Promise<void>; // your own effect

const settings = clavixEnv();

const webhooks = clavixWebhooks({
	secretFile: settings.webhookSecretFile,
	dedupe: memoryDedupeStore(), // redisWebhookDedupeStore from @softistx/alxia-redis with several instances
	resolve: async (sub) => (await findUserByClavixSub(sub)) ?? null,
	on: { 'user.disabled': async ({ user }) => revokeSessions(user.id) },
});

alxia().plugin(clavixWebhookRoute(webhooks)); // POST /webhooks/clavix
```

To drop only the link when a linked-only identity is deleted, keep `resolve` a pure lookup and add `unlinked`:

```ts
clavixWebhooks({
	// …
	resolve: async (sub) => (await findUserByClavixSub(sub)) ?? null,
	unlinked: async ({ sub }) => removeLinkedIdentity(sub), // the account stays
});
```

| Option | Default |
| --- | --- |
| `secret` or `secretFile` | one of them, required |
| `dedupe`, `resolve`, `on` | required |
| `order` | none (no ordering) |
| `tolerance` | `300000` ms |
| `maxBytes` | `65536` |
| `dedupeTtlMs` | 7 days |
| `leaseMs` | 5 minutes |
| `onLog` | none |

`@softistx/alxia-clavix/machine` is the client of Clavix's machine users API (`client_credentials`, DPoP-bound tokens, cached):

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixMachine } from '@softistx/alxia-clavix/machine';

const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));

const { sub, created } = await machine.ensureUserByEmail({ email: 'ada@example.com' });
```

| Option | Default |
| --- | --- |
| `issuer`, `clientId` | required (`fromEnv`: `CLAVIX_ISSUER`, `CLAVIX_MACHINE_CLIENT_ID`) |
| `clientSecret` or `clientSecretFile` | one of them, required (`fromEnv`: `CLAVIX_MACHINE_SECRET_FILE`) |
| `dpop` | `true` |
| `timeoutMs` | `10000` |
| `fetch`, `now` | the global `fetch`, `Date.now` |

`ensureUserByEmail` is an import of one row: it creates the account when the tenant has none, spends the tenant's import budget, takes its import lock (a call made during another import fails with a retryable `SERVICE_UNAVAILABLE`) and, with `emailVerified: true`, verifies an existing account. `emailVerified` defaults to `false`.

To read a user without creating it, use `user({ id } | { email })` (it answers `null` when there is none). It needs the `clavix:users.read` scope, so ask for it once the client is provisioned with it; the token is asked for `clavix:users` only by default.

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';
import {
	CLAVIX_MACHINE_SCOPE,
	clavixMachine,
} from '@softistx/alxia-clavix/machine';

const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }), {
	scope: CLAVIX_MACHINE_SCOPE,
});

const user = await machine.user({ email: 'ada@example.com' }); // null when the tenant has none
if (user && !user.active) await machine.enableUser(user.id);
// user.givenName, user.familyName, user.locale and user.picture (an absolute URL or null) come with it
```

An `invalid_scope` on the token means the client lacks the read scope; a `FORBIDDEN` on `user()` means the token was asked without it.

### Calling another API as a machine: `tokenSource`

`tokenSource` is the token half of the client, for any audience and scope. It caches the `client_credentials` token until shortly before it expires, shares one request between concurrent callers, and forgets a token the API refused.

```ts
import { tokenSource } from '@softistx/alxia-clavix/machine';

const tokens = tokenSource({
	origin: 'https://id.example.com',
	audience: 'https://orders.example.com',
	clientId: 'orders-worker',
	clientSecretFile: '/run/secrets/orders-worker', // or clientSecret
	scope: 'orders:read orders:write',
	dpop: true, // bind the token to a key pair of the process (default false: Bearer)
});

// the token under its own scheme (`Bearer`, or `DPoP` with a fresh proof per request),
// asked again once after a 401, a `use_dpop_nonce` answer retried once
const response = await tokens.send('https://orders.example.com/v1/orders', { method: 'GET' });
```

`get()` answers the cached `{ value, type, expiresAt }` and `invalidate(token)` forgets it, for a caller that builds its own request. Options: `origin`, `audience`, `clientId`, one of `clientSecret` and `clientSecretFile`, `scope`, `dpop`, `fetch`, `transport`, `timeoutMs`, `now`. A bad setting is a `TypeError` at construction; a refused grant is a `ClavixMachineError` (`token_refused`), whose `retryable` is true for a 408, a 429, `temporarily_unavailable` or `slow_down` and false otherwise; a failed request is not cached. Leave `authorization` and `dpop` out of `send`'s headers: it sets them.

See [Receiving Clavix webhooks](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/receiving-webhooks.md) and [Managing users with the machine client](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/machine-users.md).

## Account pictures

`@softistx/alxia-clavix/picture` serves a Clavix account's picture from your own origin, read live through the machine client and never copied: `GET /media/accounts/:accountId/picture?v=<pictureVersion>`. The picture is fetched from the issuer's origin only (no other host, no redirect elsewhere), capped in size, checked to be a raster `image/*`, and streamed with an `ETag`, a 304 and a year-long private cache when `v` is given. `authorize(request, accountId, context)` decides who may see whom (a refusal is a 404, no oracle), and reads the route's context, a viewer an earlier middleware resolved, say (type it with `clavixPictureHandler<Ctx>`); no picture is a 404 (the avatar shows initials) and an unreachable Clavix a 503. The BFF half is `accountPictureRelay` in `@softistx/alxia-react-router/media`, the avatar `src` is `accountPictureUrl`.

```ts
import { alxia } from '@softistx/alxia';
import { clavixPictureHandler, clavixPictureRoute } from '@softistx/alxia-clavix/picture';
import type { clavixMachine } from '@softistx/alxia-clavix/machine';

declare const machine: ReturnType<typeof clavixMachine>; // built with scope: CLAVIX_MACHINE_SCOPE
declare function canSee(request: Request, accountId: string): Promise<boolean>;

const picture = clavixPictureHandler({
	machine,
	issuer: 'https://acme.clavix.example.com',
	authorize: (request, accountId) => canSee(request, accountId),
});

alxia().plugin(clavixPictureRoute(picture)); // GET /media/accounts/:accountId/picture
```

The `v` is `pictureVersionOf(user.picture)`: a synchronous, dependency-free hash of the picture URL (`null` when there is no picture, otherwise 1 to 10 digits, which the route and the relay accept), so every app derives the same cache key.

```ts
import { pictureVersionOf } from '@softistx/alxia-clavix/picture';

declare const user: { id: string; picture: string | null };

// API resolver
const pictureVersion = pictureVersionOf(user.picture); // string | null

// UI: accountPictureUrl(user.id, pictureVersion ?? undefined)
//     from '@softistx/alxia-react-router/media/client'
```

Options: `machine`, `issuer`, `authorize`, `allowedOrigins`, `maxBytes` (2 MiB), `timeoutMs` (10 000), `fetch`. See [Serving account pictures](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/guide/account-pictures.md).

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

`memoryDpopReplayStore()` is the replay store for development and tests only (use it when Redis is absent, rather than a fallback of your own). No peer on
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
| `options.dpop` | `{ origin, replay, algorithms?, maxAgeSec?, clockSkewSec?, nonce? }`: verifies DPoP proofs and accepts the `DPoP` scheme; without it a token with `cnf.jkt` is refused |
| `hmacDpopNonce({ secret, ttlMs? })`, `memoryDpopReplayStore({ maxEntries? })`, `jwkThumbprint(jwk)` | a stateless server nonce; an in-process replay store (tests, one instance, bounded); the RFC 7638 thumbprint. The shared replay store is `redisDpopReplayStore` in `@softistx/alxia-redis` |
| `auth.bearer({ cookie? })` | the guard: routes after it read a `ClavixPrincipal` as `user`; a malformed token is a 401 `malformed`, and `claims` only means the issuer has no tenant; when the issuer's keys cannot be fetched it answers a 503 `keys_unavailable`, never a 401 |
| `auth.ready()` | `Promise<boolean>`, never throws: `true` once every `warm` issuer's keys are loaded (always `true` with none) |
| `auth.tenantOf(issuer)` | the tenant of an allowed issuer; `undefined` if refused or listed without a tenant |
| `requireScope(...scopes)` | a guard after `bearer()`: every scope required, else a 403 `insufficient_scope` |
| `clavixResource({ issuer, audience, origin, replay, viewerOf, requireDpop?, scope? (a string, or a list of which a token needs one), nonce?, tenant?, carries?, body?, onError? })` | a `ClavixResource<Viewer>`: `viewer` (middleware giving routes `viewer`), `streamViewer(request)` and `ready()` |
| `clavixEnv({ source?, production?, resource? })`, `clavixEnvShape({ production? })`, `ClavixEnvError` (`@softistx/alxia-clavix/env`) | the `CLAVIX_*` variables parsed eagerly into a `ClavixEnv`, or the zod shape to compose; each refused variable named in `error.issues` |
| `clavixWebhooks(options)`, `clavixWebhookRoute(webhooks, path?)`, `CLAVIX_WEBHOOK_PATH`, `memoryDedupeStore()`, `memoryStatusOrderStore()`, `DELETED_AT` (`@softistx/alxia-clavix/webhooks`) | the Clavix event receiver: `handler(request)`, `receive(request)`, an alxia route at `/webhooks/clavix`; options `secret` or `secretFile`, `dedupe`, `resolve`, `unlinked`, `on`, `order`, `tolerance`, `maxBytes`, `dedupeTtlMs`, `leaseMs`, `onLog` |
| `ClavixWebhooksOptions`, `ClavixWebhooks`, `ClavixWebhookCall`, `ClavixWebhookHandler`, `ClavixWebhookStatus`, `ClavixUserEvent`, `ClavixUserEventType`, `DedupeStore`, `DedupeClaim`, `StatusOrderStore` | the webhook types |
| `clavixMachine(options)`, `clavixMachine.fromEnv(env, extra?)`, `ClavixMachineError`, `CLAVIX_USERS_SCOPE`, `CLAVIX_USERS_READ_SCOPE`, `CLAVIX_MACHINE_SCOPE` (`@softistx/alxia-clavix/machine`) | the machine users client: `machine`, `inviteUser`, `createUser`, `importUsers`, `ensureUserByEmail`, `user`, `disableUser`, `enableUser`, `deleteUser`; options `issuer`, `clientId`, `clientSecret` or `clientSecretFile`, `scope`, `dpop`, `timeoutMs`, `fetch`, `now` |
| `clavixPictureHandler(options)`, `clavixPictureRoute(handler)`, `CLAVIX_PICTURE_PATH`, `ClavixPictureOptions<Ctx>`, `ClavixPictureHandler<Ctx>`, `ClavixPictureContextArgs` (`@softistx/alxia-clavix/picture`) | the account-picture route: `handler(request, accountId, context?)` answers 200, 304, 404, 405 or 503; options `machine`, `issuer`, `authorize`, `allowedOrigins`, `maxBytes`, `timeoutMs`, `fetch` |
| `ClavixMachineOptions`, `ClavixMachine`, `ClavixMachineIdentity`, `ClavixInvitation`, `ClavixTenantUser`, `ClavixCreateUserInput`, `ClavixImportUser`, `ClavixImportedUser`, `ClavixEnsureUserInput`, `ClavixEnsuredUser`, `ClavixMachineEnv`, `ClavixMachineReason`, `ClavixMachineCode` | the machine types |
| `ClavixPrincipal` | `subject`, `tenant`, `issuer`, `kind` (`'user'` or `'machine'`: `sub` equals `client_id` on a `client_credentials` token), `clientId`, `scopes`, `roles`, `claims` |
| `ClavixOptions`, `ClavixVerifier`, `DpopOptions`, `DpopReplayStore`, `DpopNonce`, `DpopReason`, `ClavixGuard`, `ClavixUnauthorizedBody`, `ClavixUnauthorizedProblem`, `ClavixUnavailableBody`, `ClavixUnavailableProblem`, `RequireScope`, `InsufficientScopeBody`, `InsufficientScopeProblem`, `ClavixResource`, `ClavixResourceOptions`, `ClavixViewerContext`, `ClavixViewerMiddleware`, `ClavixRefusal`, `ViewerOf`, `ClavixSubject` (and from `/env`: `ClavixEnv`, `ClavixResourceEnv`, `ClavixEnvOptions`, `ClavixEnvIssue`, `ClavixEnvSource`) | the types |

Why a token is refused (`verify` result, or the 401 `reason`; `keys_unavailable` is answered as a 503): `malformed` (not a JWT, no readable
`iss`, a required RFC 9068 claim missing or empty, or a `scope`, `roles`, `permissions` or `cnf` of the wrong shape), `issuer` (not allowed; nothing is fetched),
`audience`, `type` (header `typ` is not `at+jwt`), `signature`, `algorithm`, `expired`,
`not_yet_valid`, `key`, `keys_unavailable` (not a refusal of the token: the guard answers it as a 503 `{ error: 'unavailable' }`, never a 401), and from the guard `missing`, `claims` and the DPoP ones (`dpop_required`, `dpop_unsupported`, `dpop_malformed`, `dpop_unbound`, `dpop_proof_*`, `dpop_nonce`: see [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/troubleshooting.md)).

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/README.md): wiring an API to Clavix, issuers and tenants, the principal and scopes, readiness and warm-up, receiving webhooks, managing users with the machine client, serving account pictures, security notes.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/troubleshooting.md): an error message, and what to do about it.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/clavix/docs/roadmap.md): what is coming, and what is not planned.
- [Authenticate requests](https://github.com/softistx/alxia/blob/develop/docs/recipes/authentication.md): the recipe for bearer tokens in general.
