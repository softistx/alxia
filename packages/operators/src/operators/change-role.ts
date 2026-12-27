import { type AccountKey, actorOf } from '../account';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import { revokePending } from '../invitations/end';
import { isRole, type Role } from '../roles';
import { refuseLastOwner } from './last-owner';
import { type Operator, requireManager, toOperator } from './operator';

/** Gives the operator `id` another role; `actor` must be an owner. */
export function changeRole(
	context: Context,
	actor: AccountKey,
	id: string,
	role: Role,
): Promise<Operator> {
	if (!isRole(role)) throw new OperatorError('ROLE_INVALID');
	return context.locked(async (session) => {
		await requireManager(context, actor, session);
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
		if (target.role === 'owner') {
			const sent = await context.store.invitations
				.withSession(session)
				.findMany({
					filter: {
						status: 'pending',
						'invitedBy.issuer': target.issuer,
						'invitedBy.subject': target.subject,
					},
				});
			await revokePending(context, sent, actorOf(actor), session);
		}
		await context.audit.record(
			{
				actor: actorOf(actor),
				action: 'operator.changeRole',
				target: { type: 'operator', id: actorOf(target) },
				role,
			},
			{ session },
		);
		return toOperator(changed);
	});
}
