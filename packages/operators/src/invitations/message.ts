import type { Operator } from '../operators/operator';
import type { InvitationMessage } from '../ports';
import type { Invitation } from './invitation';

/** What the e-mail of `invitation` is made of. */
export const invitationMessage = (
	{ id, email, role, expiresAt }: Invitation,
	token: string,
	inviter: Operator,
): InvitationMessage => ({
	invitationId: id,
	email,
	role,
	token,
	expiresAt,
	inviter: {
		issuer: inviter.issuer,
		subject: inviter.subject,
		email: inviter.email,
		name: inviter.name,
	},
});
