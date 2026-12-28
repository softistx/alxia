import {
	enumeration,
	index,
	integer,
	table,
	text,
	timestamptz,
	unique,
	uuidPrimaryKey,
} from '@softistx/sql';
import { INVITATION_STATUSES } from '../invitations/invitation';
import { ROLES } from '../roles';

const at = () => timestamptz().notNull();
const required = () => text().notNull();

/** The operators: one per `(issuer, subject)`; `email` and `name` are display copies. */
export const platformOperators = table(
	{
		id: uuidPrimaryKey(),
		issuer: required(),
		subject: required(),
		email: required(),
		name: text(),
		role: enumeration(ROLES).notNull(),
		createdAt: at(),
		updatedAt: at(),
	},
	{
		indexes: (c) => [
			unique(c.issuer, c.subject),
			index(c.email),
			index(c.role),
		],
	},
);

/** The invitations: one per address, the token kept as its hash only. */
export const platformOperatorInvitations = table(
	{
		id: uuidPrimaryKey(),
		email: required(),
		role: enumeration(ROLES).notNull(),
		tokenHash: required(),
		inviterIssuer: required(),
		inviterSubject: required(),
		status: enumeration(INVITATION_STATUSES).notNull(),
		sentAt: at(),
		/** The lock turn of the last send. */
		sentTurn: integer().notNull(),
		expiresAt: at(),
		createdAt: at(),
		/** When it was accepted or revoked; deleted 30 days later. */
		endedAt: timestamptz(),
	},
	{
		indexes: (c) => [
			unique(c.email),
			index(c.status, c.createdAt),
			index(c.endedAt),
		],
	},
);

/** When each account last stopped being an operator: earlier invitations are void for it. */
export const platformOperatorRevocations = table(
	{
		id: uuidPrimaryKey(),
		issuer: required(),
		subject: required(),
		revokedAt: at(),
		/** The lock turn of that revocation: what orders it against `sentTurn`. */
		revokedTurn: integer().notNull(),
	},
	{ indexes: (c) => [unique(c.issuer, c.subject)] },
);

/** The one row every operator write updates first, so that they run one at a time. */
export const platformOperatorLock = table({
	id: text().primaryKey(),
	turn: integer().notNull(),
});

/** The platform log, appended to and never changed. */
export const platformLog = table(
	{
		id: uuidPrimaryKey(),
		actor: required(),
		action: required(),
		targetType: required(),
		targetId: required(),
		tenantId: text(),
		role: enumeration(ROLES),
		at: at(),
	},
	{
		indexes: (c) => [
			index(c.at, c.id),
			index(c.actor, c.at),
			index(c.action, c.at),
			index(c.tenantId, c.at),
		],
	},
);
