import { withTransaction } from '@softistx/mongo';
import type { ClientSession, MongoClient } from 'mongodb';
import type { Store } from '../store/port';
import { type Handles, LOCK_ID } from './handles';

/**
 * The store's `locked`: a transaction that first writes the one lock document,
 * so two of them, in any process, never both commit on what they read: the
 * second one gets a write conflict and runs again after the first.
 */
export function createLocked(
	client: MongoClient,
	lock: Handles['lock'],
): Store<ClientSession>['locked'] {
	return async (work) =>
		withTransaction(
			client,
			async (session) => {
				const taken = await lock.findOneAndUpdate(
					{ _id: LOCK_ID },
					{ $inc: { turn: 1 } },
					{ session, returnDocument: 'after' },
				);
				if (taken === null) {
					throw new Error('alxia-operators: the lock document is missing');
				}
				// The turn orders the committed writes, whatever each server's clock says.
				return work(session, taken.turn);
			},
			{
				readConcern: { level: 'snapshot' },
				writeConcern: { w: 'majority' },
				readPreference: 'primary',
			},
		);
}
