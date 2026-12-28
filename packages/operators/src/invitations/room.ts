import type { Context } from '../context';
import { OperatorError } from '../errors';
import type { Invitation } from './invitation';

/**
 * Refuses a send that would pass `maxPending`. A `replaced` invitation that is
 * still pending and unexpired keeps its place. Call it under the lock.
 */
export async function requireRoom<Tx>(
	context: Context<Tx>,
	replaced: Pick<Invitation, 'status' | 'expiresAt'> | null | undefined,
	tx: Tx,
): Promise<void> {
	const now = context.clock();
	if (replaced?.status === 'pending' && replaced.expiresAt > now) return;
	const pending = await context.store.countOpen(now, tx);
	if (pending >= context.maxPending) {
		throw new OperatorError('PENDING_INVITATIONS_LIMIT');
	}
}
