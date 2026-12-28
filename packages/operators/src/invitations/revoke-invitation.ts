import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { requireManager } from '../operators/operator';
import { revokePending } from './end';

/** Revokes a pending invitation; `false` when there is none to revoke. `actor` must be an owner. */
export function revokeInvitation<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	invitationId: string,
): Promise<boolean> {
	return context.locked(async (tx) => {
		await requireManager(context, actor, tx);
		const found = await context.store.invitationById(invitationId, tx);
		if (found === null || found.status !== 'pending') return false;
		await revokePending(context, [found], actorOf(actor), tx);
		return true;
	});
}
