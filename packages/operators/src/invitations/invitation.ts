import type { ReadDocumentOf } from '@softistx/mongo';
import type { AccountKey } from '../account';
import type { invitationsCollection } from '../collections';
import type { Role } from '../roles';

/** An invitation as a caller sees it: never its token or the token's hash. */
export interface Invitation {
	id: string;
	email: string;
	role: Role;
	status: 'pending' | 'accepted' | 'revoked';
	invitedBy: AccountKey;
	sentAt: Date;
	expiresAt: Date;
}

export const toInvitation = (
	found: ReadDocumentOf<typeof invitationsCollection>,
): Invitation => ({
	id: found.id,
	email: found.email,
	role: found.role,
	status: found.status,
	invitedBy: {
		issuer: found.invitedBy.issuer,
		subject: found.invitedBy.subject,
	},
	sentAt: found.sentAt,
	expiresAt: found.expiresAt,
});

/** Whole seconds until another e-mail may go to an address last sent at `sentAt`; `0` when it may. */
export function retryAfterSeconds(
	sentAt: Date,
	cooldownMs: number,
	now: Date,
): number {
	const wait = sentAt.getTime() + cooldownMs - now.getTime();
	return wait > 0 ? Math.ceil(wait / 1000) : 0;
}
