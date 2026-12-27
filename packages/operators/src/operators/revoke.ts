import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { refuseLastOwner } from './last-owner';
import { requireOperator, toOperator } from './operator';

/**
 * Removes the operator `id` and revokes the pending invitation of their
 * address; `actor` must be an owner. `false` when there is no such operator.
 */
export function revokeOperator(
	context: Context,
	actor: AccountKey,
	id: string,
): Promise<boolean> {
	return context.locked(async (session) => {
		await requireOperator(context, actor, 'manage', session);
		const operators = context.store.operators.withSession(session);
		const found = await operators.findById(id);
		if (found === undefined) return false;
		const target = toOperator(found);
		await refuseLastOwner(context, target, session);
		const invitations = context.store.invitations.withSession(session);
		const pending = await invitations.findFirst({
			email: target.email,
			status: 'pending',
		});
		if (pending !== undefined) {
			await invitations.update(pending._id, { status: 'revoked' });
		}
		await operators.deleteMany({ _id: found._id });
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.revoke',
				target: { type: 'operator', id: target.id },
			},
			{ session },
		);
		return true;
	});
}
