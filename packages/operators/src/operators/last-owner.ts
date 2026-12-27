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
	for (const owner of owners) {
		if (owner.id === target.id) continue;
		if (await context.accounts.active(owner)) return;
	}
	throw new OperatorError('LAST_OWNER');
}
