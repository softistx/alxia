import type { ClientSession } from 'mongodb';
import type { Context } from '../context';
import { OperatorError } from '../errors';
import type { Invitation } from './invitation';

/**
 * Refuses a send that would pass `maxPending`. A `replaced` invitation that is
 * still pending and unexpired keeps its place. Call it under the lock.
 */
export async function requireRoom(
	context: Context,
	replaced: Pick<Invitation, 'status' | 'expiresAt'> | undefined,
	session: ClientSession,
): Promise<void> {
	const now = context.clock();
	if (replaced?.status === 'pending' && replaced.expiresAt > now) return;
	const pending = await context.store.invitations
		.withSession(session)
		.count({ status: 'pending', expiresAt: { $gt: now } });
	if (pending >= context.maxPending) {
		throw new OperatorError('PENDING_INVITATIONS_LIMIT');
	}
}
