import type { ClientSession } from 'mongodb';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import type { Operator } from './operator';

/**
 * Refuses (`LAST_OWNER`) to take the owner role from `target` when no other
 * owner can sign in. Call it under the lock.
 */
export async function refuseLastOwner(
	context: Context,
	target: Operator,
	session: ClientSession,
): Promise<void> {
	if (target.role !== 'owner') return;
	const owners = await context.store.operators
		.withSession(session)
		.findMany({ filter: { role: 'owner' } });
	const answers = await Promise.allSettled(
		owners
			.filter((owner) => owner.id !== target.id)
			.map((owner) => context.accounts.active(owner)),
	);
	if (answers.some((one) => one.status === 'fulfilled' && one.value)) return;
	// No owner is known to be able to sign in: say why when a call failed.
	const failed = answers.find((one) => one.status === 'rejected');
	if (failed !== undefined) throw failed.reason;
	throw new OperatorError('LAST_OWNER');
}
