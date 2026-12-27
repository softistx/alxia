import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { requireOperator } from '../operators/operator';

/** Revokes a pending invitation; `false` when there is none to revoke. `actor` must be an owner. */
export function revokeInvitation(
	context: Context,
	actor: AccountKey,
	invitationId: string,
): Promise<boolean> {
	return context.locked(async (session) => {
		await requireOperator(context, actor, 'manage', session);
		const invitations = context.store.invitations.withSession(session);
		const found = await invitations.findById(invitationId);
		if (found === undefined || found.status !== 'pending') return false;
		await invitations.update(found._id, { status: 'revoked' });
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.revokeInvitation',
				target: { type: 'operatorInvitation', id: found.id },
			},
			{ session },
		);
		return true;
	});
}
