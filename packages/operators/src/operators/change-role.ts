import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { isRole, type Role } from '../roles';
import { refuseLastOwner } from './last-owner';
import { type Operator, requireOperator, toOperator } from './operator';

/** Gives the operator `id` another role; `actor` must be an owner. */
export function changeRole(
	context: Context,
	actor: AccountKey,
	id: string,
	role: Role,
): Promise<Operator> {
	if (!isRole(role)) throw new OperatorError('ROLE_INVALID');
	return context.locked(async (session) => {
		await requireOperator(context, actor, 'manage', session);
		const operators = context.store.operators.withSession(session);
		const found = await operators.findById(id);
		if (found === undefined) throw new OperatorError('NOT_FOUND');
		const target = toOperator(found);
		if (target.role === role) return target;
		if (role === 'owner' && !(await context.accounts.active(target))) {
			throw new OperatorError('ACCOUNT_DISABLED');
		}
		await refuseLastOwner(context, target, session);
		const changed = await operators.update(found._id, {
			role,
			updatedAt: context.clock(),
		});
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.changeRole',
				target: { type: 'operator', id: target.id },
			},
			{ session },
		);
		return toOperator(changed);
	});
}
