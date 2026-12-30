# Troubleshooting

Every refusal is an `OperatorError`: its message is its `code`, with the HTTP
`status` to answer with.

## `FORBIDDEN`

403. Read the error's `reason`:

- `not-operator`: the account is no operator. Check the `issuer` and `subject`
  you pass are the identity provider's, not your own user id. The first owner
  comes from the server command (`operatorsGrant`).
- `role`: the operator's role lacks the permission. Every mutation but `accept`
  takes an `owner`.
- `inactive`: the owner's account can no longer sign in: `accounts.active`
  answered `false`.

The `reason` is for your server: see
[Why a `FORBIDDEN`](guide.md#why-a-forbidden).

## `NOT_FOUND`

404. `changeRole` or `resend` was given an id that names no operator or
invitation. `revoke` and `revokeInvitation` answer `false` instead.

## `ALREADY_OPERATOR`

409. `invite` or `resend` to the address of an operator, or `accept` by an account that
already is one. Change the role with `changeRole`; an invitation never does.

## `LAST_OWNER`

409. The change would leave no owner who can sign in: an owner `accounts.active`
answers `false` for does not count. Make another owner first.

## `ACCOUNT_NOT_FOUND`

404. `grant` found no account for the address. Sign up (or in) once with it,
then run the command again, and check `accounts.findByEmail`.

## `ACCOUNT_DISABLED`

409. `accounts.active` answered `false`: for the account accepting or being
granted, or for the operator being promoted to `owner`.

## `EMAIL_INVALID`

400. `invite` was given something that is not an e-mail address.

## `ROLE_INVALID`

400. The role is not `owner`, `admin` or `viewer`. GraphQL enums in capitals
need mapping to these lower-case values.

## `EMAIL_NOT_VERIFIED`

403. The account has not verified its address. Verify it, then open the link
again: the invitation is not used up.

## `EMAIL_MISMATCH`

403. The signed-in account's address is not the invited one. Sign in with the
invited address; the invitation is not used up.

## `INVITATION_INVALID`

404. The token is wrong, expired, already used, revoked or replaced by a later
e-mail, or it invites an `owner` and the inviter no longer is one, or the account
was revoked as an operator after the e-mail was sent. The invitations an operator
sent are revoked when they are revoked, or demoted from `owner`. One answer on
purpose. Ask an owner to invite again.

## `INVITATION_NOT_PENDING`

409. `resend` of an invitation already accepted or revoked. Use `invite`.

## `INVITE_TOO_SOON`

429. An e-mail went to this address less than `cooldownMs` (60 s) ago. Wait
`retryAfter` seconds.

## `PENDING_INVITATIONS_LIMIT`

409. `maxPending` (500) invitations are pending and not expired. Revoke some.
`resend` of an expired invitation answers it too.

## `ACCOUNTS_TIMEOUT`

503. `accounts.active` or `accounts.findByEmail` did not answer within
`accountsTimeoutMs` (5000). Nothing was written: check the identity provider and
try again.

## `TENANT_SUSPENDED`

403. `requireTenantAccess` refused a write on a tenant that is not `active`.
Restore the tenant; its data is untouched.

## `… takes 100 values at most, not …`

A `RangeError` from the log's `page` or `count`: the list of `actor`, `action`
or `tenantId` holds more than 100 distinct values. Ask for less at a time, or
leave the filter out.

## `… takes a string or a list of strings`

A `TypeError` from the log's `page` or `count`: `actor`, `action` or `tenantId`
holds something else than a string, such as `[null]`. It is refused rather than
dropped, which would read more than you asked. `null` in place of the whole
filter is no filter.

## `Invalid cursor: made under other filters` / `Invalid cursor in paginateByCursor on "_platformLog": it was written for another scope`

The first is PostgreSQL's message, the second MongoDB's. `after` came from a `page` with other `actor`, `action` or `tenantId` values.
Start again without `after` when the filters change. The order of a list's
values does not matter.

## `Transaction numbers are only allowed on a replica set member or mongos`

MongoDB runs alone. Start it as a replica set (`--replSet rs0`, then
`rs.initiate()`), one node being enough.

## `alxia-operators: the lock document is missing`

The document of `_operatorLock` (the row of `platform_operator_lock` on
PostgreSQL) was deleted while the process ran. Restart the process: it is
written again, above every turn already stored.

## `alxia-operators: the table … is not in the schema of the db: export it from your schema`

PostgreSQL only. The `db` you passed was built from a schema without one of the
package's tables. Export the five of them from your schema, as in the
[README](../README.md#on-postgresql).

## `relation "platform_operators" does not exist`

PostgreSQL only. The tables are in the schema but not in the database: generate
a migration (`softistx-sql migrate:generate`) and run it.

## The invitation e-mail never arrived

`invite` answers before the send. Read what `mail.failed` was told, then
`resend`. Check `background` really runs its task.
