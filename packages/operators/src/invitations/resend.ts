import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { requireManager } from '../operators/operator';
import { type Invitation, retryAfterSeconds, toInvitation } from './invitation';
import { invitationMessage } from './message';
import { sendInvitation } from './send';
import { newToken } from './token';

/**
 * Sends a pending invitation again, expired or not, with a new token and
 * lifetime: the old token stops working. `actor` must be an owner, and becomes
 * the inviter.
 */
export async function resend(
	context: Context,
	actor: AccountKey,
	invitationId: string,
): Promise<Invitation> {
	const { invitation, message } = await context.locked(async (session) => {
		const inviter = await requireManager(context, actor, session);
		const invitations = context.store.invitations.withSession(session);
		const found = await invitations.findById(invitationId);
		if (found === undefined) throw new OperatorError('NOT_FOUND');
		if (found.status !== 'pending') {
			throw new OperatorError('INVITATION_NOT_PENDING');
		}
		const now = context.clock();
		const wait = retryAfterSeconds(found.sentAt, context.cooldownMs, now);
		if (wait > 0) throw new OperatorError('INVITE_TOO_SOON', wait);
		const holder = await context.store.operators
			.withSession(session)
			.findFirst({ email: found.email });
		if (holder !== undefined) throw new OperatorError('ALREADY_OPERATOR');
		// Reviving an expired one adds to the pending ones.
		if (found.expiresAt.getTime() <= now.getTime()) {
			const pending = await invitations.count({
				status: 'pending',
				expiresAt: { $gt: now },
			});
			if (pending >= context.maxPending) {
				throw new OperatorError('PENDING_INVITATIONS_LIMIT');
			}
		}
		const { token, tokenHash } = newToken(found.id);
		const sent = await invitations.update(found._id, {
			tokenHash,
			invitedBy: { issuer: inviter.issuer, subject: inviter.subject },
			sentAt: now,
			expiresAt: new Date(now.getTime() + context.invitationTtlMs),
		});
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.resendInvitation',
				target: { type: 'operatorInvitation', id: sent.id },
			},
			{ session },
		);
		const invitation = toInvitation(sent);
		return {
			invitation,
			message: invitationMessage(invitation, token, inviter),
		};
	});
	sendInvitation(context, message);
	return invitation;
}
