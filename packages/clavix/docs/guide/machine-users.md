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

### Keeping the app's copy of the profile current

An app keeps its own row per user. Re-read the user from Clavix when it changes, and at sign-in, rather than
trusting a copy that ages:

1. On `user.profileUpdated`, `user.avatarChanged` and `user.avatarRemoved` (see
   [Receiving Clavix webhooks](receiving-webhooks.md#keeping-the-profile-current)), call `machine.user({ id: event.sub })`.
2. At sign-in, do the same with the `sub` of the new session.
3. Store `name`, `givenName`, `familyName`, `locale` and `picture` on the app's row.

```ts
import type { ClavixMachine } from '@softistx/alxia-clavix/machine';

// Your own store, declared here so the example stands alone.
declare function saveProfile(
	sub: string,
	profile: {
		name: string | null;
		givenName: string | null;
		familyName: string | null;
		locale: string | null;
		pictureUrl: string | null;
	},
): Promise<void>;

export async function refreshProfile(machine: ClavixMachine, sub: string) {
	const user = await machine.user({ id: sub });
	if (user === null) return; // deleted: the `user.deleted` event handles it
	await saveProfile(sub, {
		name: user.name,
		givenName: user.givenName,
		familyName: user.familyName,
		locale: user.locale,
		pictureUrl: user.picture,
	});
}
```

Show the picture through the app's own `/media` route: the route reads the stored URL server side and
streams the bytes (or redirects the app's own storage), so the browser only ever talks to the app's origin.
Never put `picture` in an `<img src>`: it would hotlink a media origin from the browser and break under a
strict Content-Security-Policy.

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

## Errors

`error.reason` is `token_refused` (the client was refused; `code` is the OAuth error, such as
`invalid_client`), `refused` (a GraphQL error; `code` is its `extensions.code`: `USER_EXISTS`,
`INVITE_TOO_SOON`, `PENDING_INVITATIONS_LIMIT`, `BAD_USER_INPUT`, `IMPORT_INVALID`, `FORBIDDEN`, `NOT_FOUND`,
`RATE_LIMITED`, `SERVICE_UNAVAILABLE`), `unreachable` (network or timeout) or `invalid_response`.
`error.retryable` is true for an outage, `RATE_LIMITED`, `INVITE_TOO_SOON` and `SERVICE_UNAVAILABLE`, and
`error.retryAfterMs` carries `Retry-After`. The message carries no secret, token or address.
