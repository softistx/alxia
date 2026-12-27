import { defineCollection, id } from '@softistx/mongo';
import { z } from 'zod';
import { ROLES } from './roles';

const account = z.strictObject({
	issuer: z.string().min(1),
	subject: z.string().min(1),
});

/** The operators: one per `(issuer, subject)`; `email` and `name` are display copies. */
export const operatorsCollection = defineCollection({
	name: '_operators',
	schema: z.strictObject({
		_id: id(),
		issuer: z.string().min(1),
		subject: z.string().min(1),
		email: z.string(),
		name: z.string().nullable(),
		role: z.enum(ROLES),
		createdAt: z.date(),
		updatedAt: z.date(),
	}),
	indexes: [
		{
			key: { issuer: 1, subject: 1 },
			unique: true,
			name: '_operators_account',
		},
		{ key: { email: 1 }, name: '_operators_email' },
		{ key: { role: 1 }, name: '_operators_role' },
	],
});

export const INVITATION_STATUSES = ['pending', 'accepted', 'revoked'] as const;

/** The invitations: one per address, the token kept as its hash only. */
export const invitationsCollection = defineCollection({
	name: '_operatorInvitations',
	schema: z.strictObject({
		_id: id(),
		email: z.string(),
		role: z.enum(ROLES),
		tokenHash: z.string(),
		invitedBy: account,
		status: z.enum(INVITATION_STATUSES),
		sentAt: z.date(),
		expiresAt: z.date(),
		createdAt: z.date(),
	}),
	indexes: [
		{ key: { email: 1 }, unique: true, name: '_operatorInvitations_email' },
		{
			key: { status: 1, createdAt: 1 },
			name: '_operatorInvitations_status',
		},
	],
});
