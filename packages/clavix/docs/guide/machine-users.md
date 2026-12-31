# Managing users with the machine client

Clavix has a management API for the users of one tenant, called with a machine client: a confidential client
holding the `clavix:users` scope (and `clavix:users.read` to read, see `scope`) that signs in with `client_credentials`. `@softistx/alxia-clavix/machine`
is its client: it fetches and caches the token, binds it with DPoP, and wraps the GraphQL calls.

## Setup

1. In Clavix, register a confidential client for the tenant with the `clavix:users` scope. To read users, re-run Clavix's provisioning so the client
   also holds `clavix:users.read`, then pass `scope: CLAVIX_MACHINE_SCOPE`.
2. Put its secret in a file with mode `0600` and set `CLAVIX_MACHINE_CLIENT_ID` and
   `CLAVIX_MACHINE_SECRET_FILE` (see [Wiring an API](wiring-an-api.md#1-the-environment)).
3. Build the client once, from the environment:

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixMachine } from '@softistx/alxia-clavix/machine';

export const machine = clavixMachine.fromEnv(clavixEnv({ resource: true }));
```

`fromEnv` reads `CLAVIX_ISSUER`, `CLAVIX_MACHINE_CLIENT_ID` and `CLAVIX_MACHINE_SECRET_FILE`, and throws a
`TypeError` that names the one that is missing. Without `clavixEnv`, give the options yourself:

```ts
import { clavixMachine } from '@softistx/alxia-clavix/machine';

export const machine = clavixMachine({
	issuer: 'https://acme.clavix.example.com',
	clientId: 'provisioner',
	clientSecretFile: '/run/secrets/clavix_machine',
});
```

The issuer must be `https` (`http` on localhost). Every call throws a `ClavixMachineError`.

## Options

`fromEnv(env, extra?)` takes the optional ones as its second argument.

| Option | Default | What it does |
| --- | --- | --- |
| `issuer` | none, required | the tenant's issuer; `/token` and `/machine/graphql` are served from its origin |
| `clientId` | none, required | the confidential client holding `clavix:users` (and `clavix:users.read` to read) |
| `scope` | `clavix:users` | the scopes asked for, space separated; `CLAVIX_MACHINE_SCOPE` (`clavix:users clavix:users.read`) enables `user`. Clavix answers `invalid_scope` for a scope the client was not granted: re-provision it, or drop the override |
| `clientSecret` / `clientSecretFile` | none, one of them is required | the client's secret; a file is read once and refused when missing, empty or readable by group or others |
| `dpop` | `true` | bind the token to a key pair of the process (RFC 9449); `false` sends plain bearer tokens |
| `timeoutMs` | `10000` | how long one request may take; past it the call fails as `unreachable` |
| `fetch` | the global `fetch` | for a spec or a proxy |
| `now` | `Date.now` | the clock, in milliseconds |

## Calls

| Call | Does |
| --- | --- |
| `machine()` | who the token is: client, tenant and scopes |
| `inviteUser(email)` | mails an invitation; `USER_EXISTS` when the address has an account |
| `createUser(input)` | creates an active, passwordless user; `USER_EXISTS` as above |
| `importUsers(users)` | up to 500 users, all or nothing; an existing address is not created again |
| `ensureUserByEmail({ email, name?, locale?, emailVerified? })` | the `sub` of an address, **creating the account when the tenant has none** |
| `user({ id })` / `user({ email })` | the tenant user, or `null` when there is none; exactly one of the two; needs `clavix:users.read` (`scope: CLAVIX_MACHINE_SCOPE`; `FORBIDDEN` means the token was asked without it); by address it finds only the account whose login is that address |
| `disableUser(userId)` | ends the user's sessions and sign-in; idempotent |
| `enableUser(userId)` | enables a disabled user again; ended sessions stay ended; idempotent |
| `deleteUser(userId)` | deletes for good; `true` also when already gone |

## Reading a user

`user({ id })` or `user({ email })` reads one user without creating it. It needs the `clavix:users.read`
scope, which the client only asks for when you pass `scope: CLAVIX_MACHINE_SCOPE` (writes and reads), after
Clavix's provisioning has added the read scope to the client.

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
```

`CLAVIX_USERS_READ_SCOPE` (`clavix:users.read`) alone is for a client that only reads.

### What a user holds

`user()` and the other calls that answer a user (`createUser`, `disableUser`, `enableUser`) return a
`ClavixTenantUser`:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `string` | the Clavix user id, the `sub` of the user's tokens |
| `email`, `name` | `string`, `string \| null` | the sign-in address and the display name |
| `givenName`, `familyName` | `string \| null` | the profile's names, `null` when unset |
| `locale` | `string \| null` | the profile's locale, a BCP 47 tag such as `fr-CA` |
| `picture` | `string \| null` | the absolute URL of the user's picture, `null` when there is none |
| `emailVerified`, `active`, `createdAt` | `boolean`, `boolean`, `Date` | the account's state |

A field the API answers with anything else than a string or `null` is an `invalid_response`
`ClavixMachineError`, like every other field.

### Reading the profile live, keeping no copy

An app keeps only its own domain data, keyed by `sub`. It stores no copy of the name, given and family name,
photo or locale: a copy ages, and Clavix is the source. The API reads the profile live with
`machine.user({ id: sub })`, keeps the result in a short cache keyed by `sub` (5 minutes at most), and returns
it to its UI in its own GraphQL type.

The app shows the name and photo read-only. It offers no form, mutation or upload to change them, and it removes
any name or avatar edit it had. Editing happens only on the tenant's account page, reached through a « Gérer mon
profil » / "Manage my profile" link to `https://<tenant>.clavixid.com/account`.

```ts
import type { ClavixMachine, ClavixTenantUser } from '@softistx/alxia-clavix/machine';

const TTL_MS = 5 * 60_000;
const cache = new Map<string, { at: number; user: ClavixTenantUser | null }>();

export async function profileOf(machine: ClavixMachine, sub: string) {
	const hit = cache.get(sub);
	if (hit && Date.now() - hit.at < TTL_MS) return hit.user;
	const user = await machine.user({ id: sub }); // null when the tenant has no such user
	cache.set(sub, { at: Date.now(), user });
	return user;
}

export function forgetProfile(sub: string) {
	cache.delete(sub);
}
```

With several API instances, or a restart that should not empty the cache, keep the same entries in
`@softistx/redis` instead (`SET key value EX 300`, `DEL key`). The shape is the same: a key per `sub`, a
5-minute expiry.

Map the result onto the app's own GraphQL type (for example `Profile { name givenName familyName locale hasPicture }`),
never the Clavix type itself, so the schema does not depend on this package. A `null` user (deleted in Clavix)
reads as an account that is gone.

**The photo goes through the app's `/media` route.** The API fetches `picture` server side and streams the
bytes; the browser only talks to the app's origin. Never put `picture` in an `<img src>`: it would hotlink the
Clavix origin from the browser and break under a strict Content-Security-Policy. When there is no picture or
the fetch fails, show the user's initials.

**Webhooks are optional.** `user.profileUpdated`, `user.avatarChanged` and `user.avatarRemoved` (see
[Receiving Clavix webhooks](receiving-webhooks.md#keeping-the-profile-current)) only clear that cache entry
(`forgetProfile(event.sub)`), so the next read is fresh at once. Without them the profile is at most 5 minutes
old.

**Manage my profile.** Show a link to the tenant's account page, `https://<tenant>.clavixid.com/account`, where
the user edits their name, locale and picture. The app has no edit form of its own for them.

Clavix keeps one profile per person across its tenants, for accounts with the same verified email: a change
made in one tenant is read from the others.

### `ensureUserByEmail` is an import

`importUsers` is the one call that answers the `sub` whether it created the account or
found it, so `ensureUserByEmail` is an import of one row. That has three consequences:

- **It spends the import budget.** Imports are rate limited per machine client (10 an hour). Past it the call
  fails with `RATE_LIMITED` and `retryAfterMs`. Do not call it on every request; keep the `sub` once known.
- **It takes the tenant's import lock.** One import runs at a time per tenant and a second does not wait: a
  call made meanwhile fails with `SERVICE_UNAVAILABLE` (`error.retryable` is true). Retry after a short delay
  rather than at once.
- **It verifies.** `emailVerified` defaults to `false`; with `true` an existing but unverified account is
  marked verified. Pass `true` only for an address your app has proved.

Do not use it to ask whether a user exists: `user({ email })` reads without creating. The row's `externalId` is required by the API but never stored, so
the client sends a constant; the name is cut to 200 characters and an invalid `locale` is dropped.

```ts
import { machine } from './machine';

const { sub, created } = await machine.ensureUserByEmail({ email: 'ada@example.com' });
```

Retrying on a busy import:

```ts
import { ClavixMachineError } from '@softistx/alxia-clavix/machine';
import { machine } from './machine';

export async function subOf(email: string): Promise<string> {
	for (let attempt = 1; ; attempt += 1) {
		try {
			return (await machine.ensureUserByEmail({ email })).sub;
		} catch (error) {
			const busy = error instanceof ClavixMachineError && error.retryable;
			if (!busy || attempt === 3) throw error;
			const wait = error instanceof ClavixMachineError ? (error.retryAfterMs ?? 2000) : 2000;
			await Bun.sleep(wait);
		}
	}
}
```

## DPoP

By default the client proves possession of a key pair it makes at start-up (RFC 9449, ES256): the token
request and each call carry a proof, a `use_dpop_nonce` answer is retried once, and a token typed `Bearer` is
sent as `Bearer`. Pass `dpop: false` to send plain bearer tokens.

## Calling another API as a machine: `tokenSource`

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

`get()` answers the cached `{ value, type, expiresAt }` and `invalidate(token)` forgets it, for a caller that builds its own request. Options: `origin`, `audience`, `clientId`, one of `clientSecret` and `clientSecretFile`, `scope`, `dpop`, `fetch`, `transport`, `timeoutMs`, `now`. A bad setting is a `TypeError` at construction; a refused grant is a `ClavixMachineError` (`token_refused`). Leave `authorization` and `dpop` out of `send`'s headers: it sets them.

With `dpop: true` the `/token` request carries a proof, the bound token is sent as `DPoP` with a proof of its own per request (method, URL, `ath`), and the server's nonce is kept for the next one. A target API that requires DPoP from machine callers verifies it with the guard it already uses for DPoP-bound tokens (see [Wiring an API](wiring-an-api.md)).

## Errors

`error.reason` is `token_refused` (the token endpoint answered with an error; `code` is the OAuth error, such as
`invalid_client`), `refused` (a GraphQL error; `code` is its `extensions.code`: `USER_EXISTS`,
`INVITE_TOO_SOON`, `PENDING_INVITATIONS_LIMIT`, `BAD_USER_INPUT`, `IMPORT_INVALID`, `FORBIDDEN`, `NOT_FOUND`,
`RATE_LIMITED`, `SERVICE_UNAVAILABLE`), `unreachable` (network or timeout) or `invalid_response`.
`error.retryable` is true for an outage, `RATE_LIMITED`, `INVITE_TOO_SOON` and `SERVICE_UNAVAILABLE`, and for a
`token_refused` whose status is 408 or 429 or whose OAuth error is `temporarily_unavailable` or `slow_down`
(a limit, not a refusal of the client; every other `token_refused` is final). `error.retryAfterMs` carries
`Retry-After`. A failed token request is not cached: the next call asks again. The message carries no secret,
token or address.
