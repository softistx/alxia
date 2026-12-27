import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { requireManager } from '../operators/operator';
import { revokePending } from './end';

/** Revokes a pending invitation; `false` when there is none to revoke. `actor` must be an owner. */
export function revokeInvitation(
	context: Context,
	actor: AccountKey,
	invitationId: string,
): Promise<boolean> {
	return context.locked(async (session) => {
		await requireManager(context, actor, session);
		const invitations = context.store.invitations.withSession(session);
		const found = await invitations.findById(invitationId);
		if (found === undefined || found.status !== 'pending') return false;
		await revokePending(context, [found], actorOf(actor), session);
		return true;
	});
}
