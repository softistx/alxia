import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { revokePending } from '../invitations/end';
import { refuseLastOwner } from './last-owner';
import { requireManager, toOperator } from './operator';
import { recordRevocation } from './revocation';

/**
 * Removes the operator `id`, voids every invitation sent to that account
 * before now, and revokes the pending ones to their address or by them;
 * `actor` must be an owner. `false` when there is no such operator.
 */
export function revokeOperator(
	context: Context,
	actor: AccountKey,
	id: string,
): Promise<boolean> {
	return context.locked(async (session, turn) => {
		await requireManager(context, actor, session);
		const operators = context.store.operators.withSession(session);
		const found = await operators.findById(id);
		if (found === undefined) return false;
		const target = toOperator(found);
		await refuseLastOwner(context, target, session);
		const { issuer, subject } = target;
		// Sent to their stored address, or by them.
		const sent = await context.store.invitations.withSession(session).findMany({
			filter: {
				status: 'pending',
				$or: [
					{ email: target.email },
					{ 'invitedBy.issuer': issuer, 'invitedBy.subject': subject },
				],
			},
		});
		await revokePending(context, sent, actorOf(actor), session);
		await recordRevocation(context, target, turn, session);
		await operators.deleteMany({ _id: found._id });
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.revoke',
				target: { type: 'operator', id: actorOf(target) },
			},
			{ session },
		);
		return true;
	});
}
