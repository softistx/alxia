import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { revokePending } from '../invitations/end';
import { refuseLastOwner } from './last-owner';
import { requireManager } from './operator';
import { recordRevocation } from './revocation';

/**
 * Removes the operator `id`, voids every invitation sent to that account
 * before now, and revokes the pending ones to their address or by them;
 * `actor` must be an owner. `false` when there is no such operator.
 */
export function revokeOperator<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	id: string,
): Promise<boolean> {
	return context.locked(async (tx, turn) => {
		await requireManager(context, actor, tx);
		const target = await context.store.operatorById(id, tx);
		if (target === null) return false;
		await refuseLastOwner(context, target, tx);
		// Sent to their stored address, or by them.
		const sent = await context.store.pendingAbout(target.email, target, tx);
		await revokePending(context, sent, actorOf(actor), tx);
		await recordRevocation(context, target, turn, tx);
		await context.store.removeOperator(target.id, tx);
		await context.record(
			{
				actor: actorOf(actor),
				action: 'operator.revoke',
				target: { type: 'operator', id: actorOf(target) },
			},
			tx,
		);
		return true;
	});
}
