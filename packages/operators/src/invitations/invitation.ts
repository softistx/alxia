import type { AccountKey } from '../account';
import type { Role } from '../roles';
import type { InvitationRecord } from '../store/port';

/** How long an accepted or revoked invitation is kept: 30 days. */
export const ENDED_INVITATION_SECONDS = 30 * 24 * 60 * 60;

export const INVITATION_STATUSES = ['pending', 'accepted', 'revoked'] as const;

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

export const toInvitation = (found: InvitationRecord): Invitation => ({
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
