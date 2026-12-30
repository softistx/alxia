# @softistx/alxia-operators

The people who run a multi-tenant application, above its tenants: **operators**.
Roles, invitations, a platform log, tenant suspension and the command that makes
the first one, on [`@softistx/mongo`](https://www.npmjs.com/package/@softistx/mongo)
(the root import) or on PostgreSQL with
[`@softistx/sql`](https://www.npmjs.com/package/@softistx/sql)
(`@softistx/alxia-operators/sql`). The service, its rules and its refusals are
the same on both.

It has no GraphQL or HTTP dependency: it gives services and typed refusals, and
the guide has a reference SDL. Being an operator gives **no access to a tenant's
content**: nothing here reads a tenant's data.

## Install

```sh
bun add @softistx/alxia-operators @softistx/mongo mongodb zod   # MongoDB
bun add @softistx/alxia-operators @softistx/sql zod             # PostgreSQL
```

MongoDB must be a **replica set** (a single node is enough): role writes run in
a transaction. On PostgreSQL, see [On PostgreSQL](#on-postgresql).

Revoking an operator voids the invitations sent to that account (issuer and
subject) before it, and a revoked or demoted owner's pending invitations. It
does not cover the person's other accounts: check `pending()` and revoke the
invitations to their other addresses. Each `accounts` call is given
`accountsTimeoutMs` (5000) to answer.

## Set it up

Every port is yours and none has a default.

```ts
// file: operators.ts
import { createOperators, createPlatformLog } from '@softistx/alxia-operators';
import { MongoClient } from 'mongodb';

const client = new MongoClient(Bun.env['MONGO_URI'] ?? 'mongodb://localhost');
const db = client.db('platform'); // the global database, never a tenant's
const clock = () => new Date();

export const platformLog = createPlatformLog({ db, clock });

export const operators = createOperators({
	client,
	db,
	clock,
	audit: platformLog,
	accounts: {
		active: async (_key) => false, // ask your identity provider
		findByEmail: async (_email) => null, // ask your identity provider
	},
	mail: {
		invitation: async (message) => {
			// send a link holding `message.token` to `message.email`
			console.log('invite', message.invitationId);
		},
		failed: ({ invitationId, error }) => console.error(invitationId, error),
	},
	background: (task) => void setTimeout(task, 0),
});
```

## On PostgreSQL

The package creates no table. Export its five tables from your schema, under
these names, and let your migrations create them:

```ts
// file: schema.ts
export {
	platformLog,
	platformOperatorInvitations,
	platformOperatorLock,
	platformOperatorRevocations,
	platformOperators,
} from '@softistx/alxia-operators/sql';
```

```sh
softistx-sql migrate:generate --schema schema.ts --out db/migrations --name operators
softistx-sql migrate:run --url "$DATABASE_URL" --dir db/migrations
```

Then take `createOperators` and `createPlatformLog` from the `./sql` import and
give them your global database, the one with those tables in its schema:

```ts
// file: operators-sql.ts
import {
	createOperators,
	createPlatformLog,
} from '@softistx/alxia-operators/sql';
import { createDb } from '@softistx/sql';
import * as schema from './schema';

const db = createDb({ url: Bun.env['DATABASE_URL'] ?? '', schema });
const clock = () => new Date();

export const log = createPlatformLog({ db, clock });

export const operators = createOperators({
	db,
	clock,
	audit: log,
	accounts: {
		active: async (_key) => false, // ask your identity provider
		findByEmail: async (_email) => null, // ask your identity provider
	},
	mail: {
		invitation: async (message) => console.log(message.invitationId),
		failed: ({ invitationId, error }) => console.error(invitationId, error),
	},
	background: (task) => void setTimeout(task, 0),
});
```

To have the database refuse a change to the log too, see
[the guide](https://github.com/softistx/alxia/blob/develop/packages/operators/docs/guide.md#keeping-the-log-append-only).

## The first operator

```ts
// file: scripts/operators-grant.ts
import { operatorsGrant } from '@softistx/alxia-operators';
import { operators } from '../operators';

process.exit(
	await operatorsGrant(Bun.argv.slice(2), { operators, print: console.log }),
);
```

```sh
bun scripts/operators-grant.ts --email ada@example.com
```

The account must exist, be enabled and have verified the address. `--role` is
`owner` by default. Running it again changes nothing but the log.

## Guard, invite, accept

```ts no-check
await operators.require(account, 'tenants'); // or 'view', 'manage'

await operators.invite(owner, { email: 'bob@example.com', role: 'admin' });
await operators.accept(token, account); // the account's verified address

await operators.changeRole(owner, operatorId, 'viewer');
await operators.revoke(owner, operatorId);
```

## Record your own actions, suspend a tenant

```ts no-check
requireTenantAccess(tenant.status, 'write'); // TENANT_SUSPENDED

await platformLog.record({
	actor: actorOf(account),
	action: 'tenant.suspend',
	target: { type: 'tenant', id: tenant.id },
	tenantId: tenant.id,
});

const { items, nextCursor } = await platformLog.page({ tenantId: tenant.id });

// One value or a list per filter; `count` reads under the same ones.
const filter = { action: ['tenant.suspend', 'tenant.restore'] };
const total = await platformLog.count(filter);
```

## Roles

| Role | `view` | `tenants` | `manage` |
| --- | --- | --- | --- |
| `owner` | yes | yes | yes |
| `admin` | yes | yes | no |
| `viewer` | yes | no | no |

`view` reads, `tenants` manages tenants, `manage` manages operators.

## API

| Export | What it is |
| --- | --- |
| `createOperators(options)` | The service: `roleOf`, `list`, `require`, `changeRole`, `revoke`, `invite`, `resend`, `revokeInvitation`, `pending`, `accept`, `grant`, `prepare` |
| `Operators`, `OperatorsOptions` | The service and what it is built on |
| `OperatorAccounts`, `OperatorMail`, `InvitationMessage` | The ports and the e-mail's content |
| `Operator`, `Invitation`, `InviteInput`, `GrantInput` | What goes in and comes out |
| `Account`, `AccountKey`, `actorOf(account)` | An account, its key and its log string |
| `ROLES`, `Role`, `Permission`, `roleAllows(role, permission)` | The roles |
| `OperatorError`, `OPERATOR_ERRORS`, `OperatorErrorCode`, `OperatorErrorStatus`, `ForbiddenReason` | The refusals: `code`, `status`, `retryAfter`, and `reason` on `FORBIDDEN` |
| `createPlatformLog({ db, clock })` | The append-only log: `record`, `page`, `count`, `prepare`. Identifiers only: no free text |
| `@softistx/alxia-operators/sql` | The same exports over PostgreSQL: `createOperators`, `createPlatformLog`, `OperatorsOptions` (`db` instead of `client` and `db`), `PlatformLog` and `CountingPlatformLog` (`record` takes `{ tx }`), `SqlDb`, `SqlTx` and the five tables |
| `PlatformLog`, `CountingPlatformLog`, `LogEvent`, `LogEntry`, `LogFilter`, `LogFilterValue`, `LogQuery`, `LogPage`, `ACTION_PATTERN` | The log's types and the shape of an action |
| `requireTenantAccess(status, access)`, `TENANT_STATUSES`, `TenantStatus` | The suspension guard |
| `operatorsGrant(argv, deps)`, `GrantCommandDeps`, `GRANT_USAGE`, `GRANT_ACTOR` | The first-operator command |

## Documentation

- [Guide](https://github.com/softistx/alxia/blob/develop/packages/operators/docs/guide.md): ports, rules, the reference SDL and a wiring example.
- [Troubleshooting](https://github.com/softistx/alxia/blob/develop/packages/operators/docs/troubleshooting.md): one entry per refusal.
- [Roadmap](https://github.com/softistx/alxia/blob/develop/packages/operators/docs/roadmap.md)
