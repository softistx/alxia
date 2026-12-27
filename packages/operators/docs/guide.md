# Guide

## What an operator is

An operator runs the platform, above its tenants. It is keyed by the identity
provider's `(issuer, subject)`; `email` and `name` are display copies taken when
the operator was made. Being an operator gives **no access to a tenant's
content**: keep your tenant guards as they are, and never let an operator role
satisfy one.

## Ports

| Option | What you give |
| --- | --- |
| `client`, `db` | The `MongoClient` and the global database, never a tenant's. A replica set. |
| `audit` | `createPlatformLog({ db, clock })`. It joins the transaction of the write it records, so it must be on the same client. |
| `accounts.active(key)` | Whether the account can sign in. A disabled owner does not count as an owner. |
| `accounts.findByEmail(email)` | The account holding a lower-case address, for `grant` only. |
| `mail.invitation(message)` | Sends the e-mail holding the link with `message.token`. |
| `mail.failed(failure)` | Told of a send that threw: the invitation id and the error's name. |
| `background(task)` | Runs `task` after the answer. The task never rejects. |
| `clock` | `() => new Date()`. |

`invitationTtlMs` (7 days), `cooldownMs` (60 s) and `maxPending` (500) are the
only options with a default.

The `accounts` port is called while a transaction is open: keep it quick.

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
- Revoking an operator also revokes the pending invitation of their address.
- `resend` sends a new token, voids the old one, restarts the lifetime and makes
  the caller the inviter.
- Every mutation takes the `actor` and checks, in the same transaction, that the
  actor is an owner. The reads (`roleOf`, `list`, `pending`) take none: call
  `require` first.
- `grant` checks no actor. Call it from a server command, never from a request.

## One lock

Every role and invitation write runs in a transaction that first updates one
document of `_operatorLock`. Two such writes, in any processes, conflict, and
MongoDB's driver runs the second again after the first. So two owners demoting
each other at once leave one owner.

## Collections

`_operators`, `_operatorInvitations`, `_operatorLock` and `_platformLog`, in the
database you pass. They are created, with their indexes, by the first call, or
by `await operators.prepare()` at start-up.

## The platform log

An entry is `{ actor, action, target: { type, id }, tenantId, at }`:
identifiers only. Never put a name, an address or a value in one of them. An
`action` is `noun.verb` in camelCase. The package writes `operator.invite`,
`operator.resendInvitation`, `operator.revokeInvitation`, `operator.accept`,
`operator.changeRole`, `operator.revoke` and `operator.grant`, in the same
transaction as the change: a failed write fails the change.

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
`tenant.restore` and `tenant.setPlan`. `page` reads newest first, 20 at a time
(100 at most: a larger `limit` gives 100), filtered by `actor`, `action` and `tenantId`; pass `nextCursor`
back as `after` with the same filters.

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
		actor: String
		action: String
		tenantId: ID
		after: String
		limit: Int
	): PlatformLogPage!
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
}
```

## A wiring example

Resolvers stay thin: guard the reads, pass the actor to the mutations and word
`OperatorError` by its `code`. Count `acceptOperatorInvitation` against the
client's address before calling `accept`.

```ts
import {
	OperatorError,
	type Operators,
	type PlatformLog,
	type Account,
	type Role,
} from '@softistx/alxia-operators';

export const platformResolvers = (
	operators: Operators,
	log: PlatformLog,
	viewer: () => Account,
) => ({
	operators: async () => {
		await operators.require(viewer(), 'view');
		return operators.list();
	},
	operatorInvitations: async () => {
		await operators.require(viewer(), 'manage');
		return operators.pending();
	},
	platformLog: async (query: { tenantId?: string; after?: string }) => {
		await operators.require(viewer(), 'view');
		return log.page(query);
	},
	inviteOperator: (email: string, role: Role) =>
		operators.invite(viewer(), { email, role }),
	acceptOperatorInvitation: (token: string) =>
		operators.accept(token, viewer()),
	changeOperatorRole: (id: string, role: Role) =>
		operators.changeRole(viewer(), id, role),
	revokeOperator: (id: string) => operators.revoke(viewer(), id),
});

export const answer = (error: unknown) =>
	error instanceof OperatorError
		? { code: error.code, status: error.status, retryAfter: error.retryAfter }
		: null;
```
