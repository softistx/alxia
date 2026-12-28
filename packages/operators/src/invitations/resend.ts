import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { requireManager } from '../operators/operator';
import { type Invitation, retryAfterSeconds, toInvitation } from './invitation';
import { invitationMessage } from './message';
import { requireRoom } from './room';
import { sendInvitation } from './send';
import { newToken } from './token';

/**
 * Sends a pending invitation again, expired or not, with a new token and
 * lifetime: the old token stops working. `actor` must be an owner, and becomes
 * the inviter.
 */
export async function resend<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	invitationId: string,
): Promise<Invitation> {
	const { invitation, message } = await context.locked(async (tx, turn) => {
		const inviter = await requireManager(context, actor, tx);
		const found = await context.store.invitationById(invitationId, tx);
		if (found === null) throw new OperatorError('NOT_FOUND');
		if (found.status !== 'pending') {
			throw new OperatorError('INVITATION_NOT_PENDING');
		}
		const now = context.clock();
		const wait = retryAfterSeconds(found.sentAt, context.cooldownMs, now);
		if (wait > 0) throw new OperatorError('INVITE_TOO_SOON', wait);
		const holder = await context.store.operatorByEmail(found.email, tx);
		if (holder !== null) throw new OperatorError('ALREADY_OPERATOR');
		await requireRoom(context, found, tx);
		const { token, tokenHash } = newToken(found.id);
		const sent = await context.store.resendInvitation(
			found.id,
			{
				tokenHash,
				invitedBy: { issuer: inviter.issuer, subject: inviter.subject },
				sentAt: now,
				sentTurn: turn,
				expiresAt: new Date(now.getTime() + context.invitationTtlMs),
			},
			tx,
		);
		await context.record(
			{
				actor: actorOf(actor),
				action: 'operator.resendInvitation',
				target: { type: 'operatorInvitation', id: sent.id },
			},
			tx,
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
