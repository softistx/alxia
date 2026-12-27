import { getCollection, syncCollections } from '@softistx/mongo';
import type { Db } from 'mongodb';
import { invitationsCollection, operatorsCollection } from '../collections';

export const LOCK_COLLECTION = '_operatorLock';
export const LOCK_ID = 'writes';

export interface LockDocument {
	_id: string;
	turn: number;
}

export function createStore(db: Db) {
	return {
		operators: getCollection(db, operatorsCollection),
		invitations: getCollection(db, invitationsCollection),
		lock: db.collection<LockDocument>(LOCK_COLLECTION),
		/** The collections, their indexes and the lock document. */
		async prepare(): Promise<void> {
			await syncCollections(db, [operatorsCollection, invitationsCollection]);
			await db
				.collection<LockDocument>(LOCK_COLLECTION)
				.updateOne(
					{ _id: LOCK_ID },
					{ $setOnInsert: { turn: 0 } },
					{ upsert: true, writeConcern: { w: 'majority' } },
				);
		},
	};
}

export type Store = ReturnType<typeof createStore>;
