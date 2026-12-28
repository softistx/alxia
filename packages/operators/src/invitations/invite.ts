import { z } from 'zod';
import { type AccountKey, actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { requireManager } from '../operators/operator';
import { isRole, type Role } from '../roles';
import { recordRevoked } from './end';
import { type Invitation, retryAfterSeconds, toInvitation } from './invitation';
import { invitationMessage } from './message';
import { requireRoom } from './room';
import { sendInvitation } from './send';
import { newToken } from './token';

const address = z.email().max(254);

export interface InviteInput {
	email: string;
	role: Role;
}

/**
 * Invites an address, whether or not an account holds it: nothing is granted
 * until `accept`. The address's previous invitation is replaced once the
 * cooldown has passed. `actor` must be an owner.
 */
export async function invite<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	input: InviteInput,
): Promise<Invitation> {
	if (!isRole(input.role)) throw new OperatorError('ROLE_INVALID');
	const email = normalizeEmail(input.email);
	if (!address.safeParse(email).success) {
		throw new OperatorError('EMAIL_INVALID');
	}
	const { invitation, message } = await context.locked(async (tx, turn) => {
		const inviter = await requireManager(context, actor, tx);
		const holder = await context.store.operatorByEmail(email, tx);
		if (holder !== null) throw new OperatorError('ALREADY_OPERATOR');
		const now = context.clock();
		const previous = await context.store.invitationTo(email, tx);
		if (previous !== null) {
			const wait = retryAfterSeconds(previous.sentAt, context.cooldownMs, now);
			if (wait > 0) throw new OperatorError('INVITE_TOO_SOON', wait);
		}
		await requireRoom(context, previous, tx);
		if (previous?.status === 'pending') {
			await recordRevoked(context, previous.id, actorOf(actor), tx);
		}
		let token = '';
		const created = await context.store.replaceInvitation(
			{
				email,
				role: input.role,
				invitedBy: { issuer: inviter.issuer, subject: inviter.subject },
				sentAt: now,
				sentTurn: turn,
				expiresAt: new Date(now.getTime() + context.invitationTtlMs),
			},
			(id) => {
				const made = newToken(id);
				token = made.token;
				return made.tokenHash;
			},
			tx,
		);
		await context.record(
			{
				actor: actorOf(actor),
				action: 'operator.invite',
				target: { type: 'operatorInvitation', id: created.id },
				role: input.role,
			},
			tx,
		);
		const invitation = toInvitation(created);
		return {
			invitation,
			message: invitationMessage(invitation, token, inviter),
		};
	});
	sendInvitation(context, message);
	return invitation;
}
