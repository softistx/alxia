import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { type AccountKey, actorOf, normalizeEmail } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { requireManager } from '../operators/operator';
import { isRole, type Role } from '../roles';
import { recordRevoked } from './end';
import { type Invitation, retryAfterSeconds, toInvitation } from './invitation';
import { invitationMessage } from './message';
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
export async function invite(
	context: Context,
	actor: AccountKey,
	input: InviteInput,
): Promise<Invitation> {
	if (!isRole(input.role)) throw new OperatorError('ROLE_INVALID');
	const email = normalizeEmail(input.email);
	if (!address.safeParse(email).success) {
		throw new OperatorError('EMAIL_INVALID');
	}
	const { invitation, message } = await context.locked(async (session) => {
		const inviter = await requireManager(context, actor, session);
		const holder = await context.store.operators
			.withSession(session)
			.findFirst({ email });
		if (holder !== undefined) throw new OperatorError('ALREADY_OPERATOR');
		const invitations = context.store.invitations.withSession(session);
		const now = context.clock();
		const previous = await invitations.findFirst({ email });
		if (previous !== undefined) {
			const wait = retryAfterSeconds(previous.sentAt, context.cooldownMs, now);
			if (wait > 0) throw new OperatorError('INVITE_TOO_SOON', wait);
		}
		if (previous?.status !== 'pending') {
			const pending = await invitations.count({
				status: 'pending',
				expiresAt: { $gt: now },
			});
			if (pending >= context.maxPending) {
				throw new OperatorError('PENDING_INVITATIONS_LIMIT');
			}
		}
		if (previous?.status === 'pending') {
			await recordRevoked(context, previous.id, actorOf(actor), session);
		}
		if (previous !== undefined) {
			await invitations.deleteMany({ _id: previous._id });
		}
		const _id = new ObjectId();
		const { token, tokenHash } = newToken(_id.toHexString());
		const created = await invitations.create({
			_id,
			email,
			role: input.role,
			tokenHash,
			invitedBy: { issuer: inviter.issuer, subject: inviter.subject },
			status: 'pending',
			sentAt: now,
			expiresAt: new Date(now.getTime() + context.invitationTtlMs),
			createdAt: now,
			endedAt: null,
		});
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.invite',
				target: { type: 'operatorInvitation', id: created.id },
				role: input.role,
			},
			{ session },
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
