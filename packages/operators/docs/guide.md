# Guide

## What an operator is

An operator runs the platform, above its tenants. It is keyed by the identity
provider's `(issuer, subject)`; `email` and `name` are display copies taken when
the operator was made. Being an operator gives **no access to a tenant's
content**: keep your tenant guards as they are, and never let an operator role
satisfy one.

## Ports

The table and the examples are the MongoDB ones. On
[PostgreSQL](#on-postgresql), `db` replaces `client` and `db`; every other port
is the same.

| Option | What you give |
| --- | --- |
| `client`, `db` | The `MongoClient` and the global database, never a tenant's. A replica set. |
| `audit` | `createPlatformLog({ db, clock })`. It joins the transaction of the write it records, so it must be on the same client. |
| `accounts.active(key)` | Whether the account can sign in. A disabled owner does not count as an owner, and can do no `manage` mutation. |
| `accounts.findByEmail(email)` | The account holding a lower-case address, for `grant` only. |
| `mail.invitation(message)` | Sends the e-mail holding the link with `message.token`. |
| `mail.failed(failure)` | Told of a send that threw: the invitation id and the error's name. |
| `background(task)` | Runs `task` after the answer. The task never rejects. A rejection of `background` itself goes to `mail.failed`, which may be async too. |
| `clock` | `() => new Date()`. |

`invitationTtlMs` (7 days), `cooldownMs` (60 s), `maxPending` (500) and
`accountsTimeoutMs` (5000) are the only options with a default.

The `accounts` port is mostly called while a transaction is open: keep it quick.
A call that takes more than `accountsTimeoutMs` refuses the operation with
`ACCOUNTS_TIMEOUT`, and nothing is written.

## Rules

- An address that already has an account still gets an invitation: nothing is
  granted until it is accepted.
- The token is e-mailed once, stored as its SHA-256 hash, compared in constant
  time, used once and expires. Keep it out of your logs: put it in the URL
  fragment or post it, rather than in a query string your proxy records.
- `accept(token, account)` needs a verified e-mail equal to the invited one. An
  `owner` invitation is void when its inviter is no longer an owner who can
  sign in. An account that is already an operator is refused: a role changes
  through `changeRole` only.
- The last owner who can sign in cannot be demoted or revoked, by `changeRole`,
  `revoke` or `grant`.
- Revoking an operator voids, for that account (issuer and subject) only, the
  invitations sent before the revocation, whatever address they went to:
  `accept` answers `INVITATION_INVALID`. An invitation sent or resent
  afterwards works. "Before" is the order of the writes, not of the servers'
  clocks.
- That does not stop the person: with a second account on an invited address,
  they can still accept a pending invitation. After revoking someone, read
  `pending()` and `revokeInvitation` the invitations to their other addresses.
- Revoking an operator also revokes the pending invitation of their stored
  address.
- When an operator is revoked, or an owner is demoted (by `changeRole` or
  `grant`), the pending invitations they sent are revoked.
- Every `manage` mutation is refused (`FORBIDDEN`) when the actor's account can
  no longer sign in.
- An accepted or revoked invitation is deleted by a TTL index 30 days after it
  ended.
- `resend` sends a new token, voids the old one, restarts the lifetime and makes
  the caller the inviter. It refuses an address that now belongs to an operator,
  and reviving an expired invitation, by `resend` or `invite`, counts against
  `maxPending`.
- Every mutation takes the `actor` and checks, in the same transaction, that the
  actor is an owner. The reads (`roleOf`, `list`, `pending`) take none: call
  `require` first.
- `grant` checks no actor. Call it from a server command, never from a request.

## Why a `FORBIDDEN`

A `FORBIDDEN` thrown by the service carries a `reason`:

| `reason` | When |
| --- | --- |
| `not-operator` | The account is no operator. |
| `role` | The operator's role lacks the permission. |
| `inactive` | A `manage` mutation by an owner `accounts.active` answers `false` for. `require` does not ask `accounts`, so it never throws this one. |

An application that hides its console from everybody else answers "not found" to
`not-operator` and "forbidden" to the others, from the one call:

```ts
import { OperatorError } from '@softistx/alxia-operators';

export const statusOf = (error: OperatorError): number =>
	error.reason === 'not-operator' ? 404 : error.status;
```

The `reason` is for your mapping only. `message`, `code` and `status` are the
same for all three, and GraphQL or HTTP answers built by alxia do not send
`reason`. Do not copy it into your own answer, nor serialise the error whole:
it would tell a stranger that the console exists. Where you answer 404, give
the body your other 404s give, not the `FORBIDDEN` code.

## One lock

On MongoDB, every role and invitation write runs in a transaction that first updates one
document of `_operatorLock`. Two such writes, in any processes, conflict, and
MongoDB's driver runs the second again after the first. So two owners demoting
each other at once leave one owner.

## Collections

On MongoDB: `_operators`, `_operatorInvitations`, `_operatorRevocations`, `_operatorLock`
and `_platformLog`, in the database you pass. They are created, with their indexes, by the first call, or
by `await operators.prepare()` at start-up.

## On PostgreSQL

Import from `@softistx/alxia-operators/sql`; the
[README](https://github.com/softistx/alxia/blob/develop/packages/operators/README.md#on-postgresql)
shows the wiring. It differs from MongoDB in this:

- **No table is created.** Export `platformOperators`,
  `platformOperatorInvitations`, `platformOperatorRevocations`,
  `platformOperatorLock` and `platformLog` from your schema and generate a
  migration. `prepare` checks that they are in the schema of `db` and writes the
  lock row.
- **The lock** is the one row of `platform_operator_lock`, updated first in a
  `read committed` transaction. One process also queues its writes, so that
  waiting ones hold no connection of the pool. A write that calls
  `accounts.active` against the same database needs a second connection: give
  the pool `max` of 2 or more.
- **Ids** are uuids. Another kind of id is answered as one that does not exist.
- **Ended invitations** have no expiry index: those ended more than 30 days ago
  are deleted when the next invitation is made.
- **Your own log entry** joins your transaction with `tx`, where MongoDB takes a
  `session`:

```ts
import { actorOf, type AccountKey } from '@softistx/alxia-operators';
import type { PlatformLog, SqlDb, SqlTx } from '@softistx/alxia-operators/sql';

export const suspendTenant = (
	db: SqlDb,
	log: PlatformLog,
	/** Your write to your tenants. */
	suspend: (tx: SqlTx, id: string) => Promise<void>,
	account: AccountKey,
	id: string,
) =>
	db.transaction(async (tx) => {
		await suspend(tx, id);
		await log.record(
			{
				actor: actorOf(account),
				action: 'tenant.suspend',
				target: { type: 'tenant', id },
				tenantId: id,
			},
			{ tx },
		);
	});
```

### Keeping the log append-only

The package offers no way to change an entry. To have PostgreSQL refuse it too,
add a trigger to the migration that creates `platform_log`:

```sql
CREATE FUNCTION refuse_platform_log_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'platform_log is append-only';
END $$;

CREATE TRIGGER platform_log_append_only
	BEFORE UPDATE OR DELETE ON platform_log
	FOR EACH ROW EXECUTE FUNCTION refuse_platform_log_change();

CREATE TRIGGER platform_log_no_truncate
	BEFORE TRUNCATE ON platform_log
	FOR EACH STATEMENT EXECUTE FUNCTION refuse_platform_log_change();
```

## The platform log

An entry is `{ actor, action, target: { type, id }, tenantId, role, at }`:
identifiers and a role only. Never put a name, an address or a value in one of
them. There is no free text either, such as the reason of a suspension: the log
is append-only, so a name typed there could never be removed. Keep such a note
in your own data, on the record the action changed, written in the same
transaction as the entry. An `action` is `noun.verb` in camelCase. The package writes
`operator.invite`, `operator.resendInvitation`, `operator.revokeInvitation`,
`operator.accept`, `operator.changeRole`, `operator.revoke` and
`operator.grant`, in the same transaction as the change: a failed write fails
the change.

The target of an entry about an operator is `actorOf(operator)`
(`issuer#subject`), so it still names them once they are revoked. `role` is the
role given, on `invite`, `accept`, `changeRole` and `grant`, else `null`. Every
invitation that is revoked, by hand, by a cascade or by a new invite to the same
address, has its own `operator.revokeInvitation` entry.

Record your own actions with `record`, awaited, so that a failed write fails the
request. To make your write and its entry atomic, pass your transaction's
`session`:

```ts no-check
await withTransaction(client, async (session) => {
	await tenants.withSession(session).update(id, { status: 'suspended' });
	await platformLog.record(
		{
			actor: actorOf(account),
			action: 'tenant.suspend',
			target: { type: 'tenant', id },
			tenantId: id,
		},
		{ session },
	);
});
```

The suggested tenant actions are `tenant.create`, `tenant.suspend`,
`tenant.restore` and `tenant.setPlan`.

### Reading the log

`page` reads newest first, 20 at a time (100 at most: a larger `limit` gives
100), filtered by `actor`, `action` and `tenantId`; pass `nextCursor` back as
`after` with the same filters. `count` says how many entries those filters
match, so a page never pays for a total it does not show:

```ts
import type { CountingPlatformLog } from '@softistx/alxia-operators';

export const suspensions = async (
	log: CountingPlatformLog,
	tenantIds: string[],
) => {
	const filter = {
		action: ['tenant.suspend', 'tenant.restore'],
		tenantId: tenantIds,
	};
	return {
		...(await log.page(filter)),
		total: await log.count(filter),
	};
};
```

- Each filter takes one value or a list. An entry matches any value of a list,
  and every filter given.
- `null` is no filter, as `undefined` is, so a nullable GraphQL argument passes
  as it is. There is no filter for the entries without a tenant.
- An item of a list that is not a string, or any other value, throws a
  `TypeError` naming the filter.
- **An empty list filters nothing.** When the list is what a viewer may see,
  answer no entry yourself for an empty one.
- A list holds 100 distinct values at most, else `page` and `count` throw a
  `RangeError`.
- A cursor is bound to the values chosen, not to their order or repetition.
- `createPlatformLog` gives a `CountingPlatformLog`, which is a `PlatformLog`
  with `count`. `count` is a second read: an entry written between the two shows
  in one and not in the other.
- With several values, the database may sort the matches before it cuts the
  page.

## Suspended tenants

A tenant's status is `active` or `suspended`, stored where you keep your
tenants. `requireTenantAccess(status, 'read' | 'write')` goes on the tenant's
entry point: a suspended tenant is read-only and a write answers
`TENANT_SUSPENDED`. Nothing is deleted. Any status other than `active` is taken
as suspended.

## A reference SDL

Yours to adapt. Do not expose these over MCP: managing who runs the platform is
not something an agent does.

```graphql
enum OperatorRole {
	OWNER
	ADMIN
	VIEWER
}

enum OperatorInvitationStatus {
	PENDING
	ACCEPTED
	REVOKED
}

type Operator {
	id: ID!
	email: String!
	name: String
	role: OperatorRole!
	createdAt: DateTime!
}

type OperatorInvitation {
	id: ID!
	email: String!
	role: OperatorRole!
	status: OperatorInvitationStatus!
	sentAt: DateTime!
	expiresAt: DateTime!
}

type PlatformLogTarget {
	type: String!
	id: ID!
}

type PlatformLogEntry {
	id: ID!
	actor: String!
	action: String!
	target: PlatformLogTarget!
	tenantId: ID
	role: OperatorRole
	at: DateTime!
}

type PlatformLogPage {
	items: [PlatformLogEntry!]!
	nextCursor: String
}

type Query {
	"The viewer's role, or null."
	operatorRole: OperatorRole
	"view"
	operators: [Operator!]!
	"manage"
	operatorInvitations: [OperatorInvitation!]!
	"view"
	platformLog(
		actor: [String!]
		action: [String!]
		tenantId: [ID!]
		after: String
		limit: Int
	): PlatformLogPage!
	"view"
	platformLogCount(actor: [String!], action: [String!], tenantId: [ID!]): Int!
}

type Mutation {
	"manage"
	inviteOperator(email: String!, role: OperatorRole!): OperatorInvitation!
	"manage"
	resendOperatorInvitation(id: ID!): OperatorInvitation!
	"manage"
	revokeOperatorInvitation(id: ID!): Boolean!
	"Signed in; the token is the authorization."
	acceptOperatorInvitation(token: String!): Operator!
	"manage"
	changeOperatorRole(id: ID!, role: OperatorRole!): Operator!
	"manage"
	revokeOperator(id: ID!): Boolean!
	"tenants"
	suspendTenant(id: ID!): Boolean!
}
```

## A wiring example

Resolvers stay thin: guard the reads, pass the actor to the mutations and word
`OperatorError` by its `code`. Count `acceptOperatorInvitation` against the
client's address before calling `accept`.

```ts
import {
	type Account,
	actorOf,
	type CountingPlatformLog,
	type LogFilter,
	OperatorError,
	type Operators,
	type Role,
} from '@softistx/alxia-operators';
import { withTransaction } from '@softistx/mongo';
import type { ClientSession, MongoClient } from 'mongodb';

export const platformResolvers = (deps: {
	client: MongoClient;
	operators: Operators;
	log: CountingPlatformLog;
	viewer: () => Account;
	/** Your write to your tenants. */
	setTenantStatus: (
		id: string,
		status: 'active' | 'suspended',
		session: ClientSession,
	) => Promise<void>;
}) => {
	const { client, operators, log, viewer, setTenantStatus } = deps;
	return {
		operatorRole: () => operators.roleOf(viewer()),
		operators: async () => {
			await operators.require(viewer(), 'view');
			return operators.list();
		},
		operatorInvitations: async () => {
			await operators.require(viewer(), 'manage');
			return operators.pending();
		},
		platformLog: async ({
			limit,
			...query
		}: LogFilter & { after?: string | null; limit?: number | null }) => {
			await operators.require(viewer(), 'view');
			return log.page({ ...query, ...(limit == null ? {} : { limit }) });
		},
		platformLogCount: async (filter: LogFilter) => {
			await operators.require(viewer(), 'view');
			return log.count(filter);
		},
		inviteOperator: (email: string, role: Role) =>
			operators.invite(viewer(), { email, role }),
		resendOperatorInvitation: (id: string) => operators.resend(viewer(), id),
		revokeOperatorInvitation: (id: string) =>
			operators.revokeInvitation(viewer(), id),
		acceptOperatorInvitation: (token: string) =>
			operators.accept(token, viewer()),
		changeOperatorRole: (id: string, role: Role) =>
			operators.changeRole(viewer(), id, role),
		revokeOperator: (id: string) => operators.revoke(viewer(), id),
		async suspendTenant(id: string) {
			const actor = viewer();
			await operators.require(actor, 'tenants');
			await withTransaction(client, async (session) => {
				await setTenantStatus(id, 'suspended', session);
				await log.record(
					{
						actor: actorOf(actor),
						action: 'tenant.suspend',
						target: { type: 'tenant', id },
						tenantId: id,
					},
					{ session },
				);
			});
			return true;
		},
	};
};

export const answer = (error: unknown) =>
	error instanceof OperatorError
		? { code: error.code, status: error.status, retryAfter: error.retryAfter }
		: null;
```

The first owner comes from the server command, before anyone can invite:

```sh
bun scripts/operators-grant.ts --email ada@example.com
```

That script is `operatorsGrant(Bun.argv.slice(2), { operators, print:
console.log })`, shown in the package's README.
