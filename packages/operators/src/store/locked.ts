import { withTransaction } from '@softistx/mongo';
import type { ClientSession, MongoClient } from 'mongodb';
import { LOCK_ID, type Store } from './store';

/**
 * Runs `work` in a transaction that first writes the one lock document, so two
 * of them, in any process, never both commit on what they read: the second one
 * gets a write conflict and runs again after the first. `work` may run more
 * than once, so it only reads, and writes through `session`.
 */
export type Locked = <T>(
	work: (session: ClientSession) => Promise<T>,
) => Promise<T>;

export function createLocked(
	client: MongoClient,
	lock: Store['lock'],
	ready: () => Promise<void>,
): Locked {
	return async (work) => {
		await ready();
		return withTransaction(
			client,
			async (session) => {
				const taken = await lock.updateOne(
					{ _id: LOCK_ID },
					{ $inc: { turn: 1 } },
					{ session },
				);
				// Without the document nothing serialises the writes: refuse to run.
				if (taken.matchedCount !== 1) {
					throw new Error('alxia-operators: the lock document is missing');
				}
				return work(session);
			},
			{
				readConcern: { level: 'snapshot' },
				writeConcern: { w: 'majority' },
				readPreference: 'primary',
			},
		);
	};
}
