import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { revokeSentBy } from '../invitations/end';
import { isRole, type Role } from '../roles';
import { refuseLastOwner } from './last-owner';
import { type Operator, requireManager } from './operator';

/** Gives the operator `id` another role; `actor` must be an owner. */
export function changeRole<Tx>(
	context: Context<Tx>,
	actor: AccountKey,
	id: string,
	role: Role,
): Promise<Operator> {
	if (!isRole(role)) throw new OperatorError('ROLE_INVALID');
	return context.locked(async (tx) => {
		await requireManager(context, actor, tx);
		const target = await context.store.operatorById(id, tx);
		if (target === null) throw new OperatorError('NOT_FOUND');
		if (target.role === role) return target;
		if (role === 'owner' && !(await context.accounts.active(target))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		await refuseLastOwner(context, target, tx);
		const changed = await context.store.changeOperator(
			target.id,
			{ role, updatedAt: context.clock() },
			tx,
		);
		if (target.role === 'owner') {
			await revokeSentBy(context, target, actorOf(actor), tx);
		}
		await context.record(
			{
				actor: actorOf(actor),
				action: 'operator.changeRole',
				target: { type: 'operator', id: actorOf(target) },
				role,
			},
			tx,
		);
		return changed;
	});
}
