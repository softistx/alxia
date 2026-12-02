# Managing users with the machine client

Clavix has a management API for the users of one tenant, called with a machine client: a confidential client
holding the `clavix:users` scope that signs in with `client_credentials`. `@softistx/alxia-clavix/machine`
is its client: it fetches and caches the token, binds it with DPoP, and wraps the GraphQL calls.

## Setup

1. In Clavix, register a confidential client for the tenant with the `clavix:users` scope.
2. Put its secret in a file with mode `0600` and set `CLAVIX_MACHINE_CLIENT_ID` and
   `CLAVIX_MACHINE_SECRET_FILE` (see [Wiring an API](wiring-an-api.md#1-the-environment)).
3. Build the client once:

```ts
import { clavixEnv } from '@softistx/alxia-clavix/env';
import { clavixMachine } from '@softistx/alxia-clavix/machine';

const settings = clavixEnv({ resource: true });

export const machine = clavixMachine({
	issuer: settings.issuer,
	clientId: settings.machineClientId ?? '',
	clientSecretFile: settings.machineSecretFile,
});
```

The issuer must be `https` (`http` on localhost). Every call throws a `ClavixMachineError`.

## Calls

| Call | Does |
| --- | --- |
| `machine()` | who the token is: client, tenant and scopes |
| `inviteUser(email)` | mails an invitation; `USER_EXISTS` when the address has an account |
| `createUser(input)` | creates an active, passwordless user; `USER_EXISTS` as above |
| `importUsers(users)` | up to 500 users, all or nothing; an existing address is left as it is |
| `resolveByEmail({ email, name?, locale?, emailVerified? })` | the `sub` of an address, **creating the account when the tenant has none** |
| `disableUser(userId)` | ends the user's sessions and sign-in; idempotent; there is no enable |
| `deleteUser(userId)` | deletes for good; `true` also when already gone |

Clavix has no read by e-mail. `resolveByEmail` is therefore an import with the address as `externalId`: it
answers `{ sub, created }` whether it created the account or found it. Do not call it to ask whether a user
exists. The name is cut to 200 characters and an invalid `locale` is dropped.

```ts
import { machine } from './machine';

const { sub, created } = await machine.resolveByEmail({ email: 'ada@example.com', emailVerified: true });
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
