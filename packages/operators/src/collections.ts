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

/** When each account last stopped being an operator: earlier invitations are void for it. */
export const revocationsCollection = defineCollection({
	name: '_operatorRevocations',
	schema: z.strictObject({
		_id: id(),
		issuer: z.string().min(1),
		subject: z.string().min(1),
		revokedAt: z.date(),
		/** The lock turn of that revocation: what orders it against `sentTurn`. */
		revokedTurn: z.number().int(),
	}),
	indexes: [
		{
			key: { issuer: 1, subject: 1 },
			unique: true,
			name: '_operatorRevocations_account',
		},
	],
});

/** How long an accepted or revoked invitation is kept: 30 days. */
export const ENDED_INVITATION_SECONDS = 30 * 24 * 60 * 60;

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
		/** The lock turn of the last send. */
		sentTurn: z.number().int(),
		expiresAt: z.date(),
		createdAt: z.date(),
		/** When it was accepted or revoked; MongoDB deletes it 30 days later. */
		endedAt: z.date().nullable(),
	}),
	indexes: [
		{ key: { email: 1 }, unique: true, name: '_operatorInvitations_email' },
		{
			key: { status: 1, createdAt: 1 },
			name: '_operatorInvitations_status',
		},
		{
			key: { endedAt: 1 },
			expireAfterSeconds: ENDED_INVITATION_SECONDS,
			name: '_operatorInvitations_ended',
		},
	],
});
