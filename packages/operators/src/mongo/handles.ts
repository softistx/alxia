import { getCollection, syncCollections } from '@softistx/mongo';
import type { Db } from 'mongodb';
import {
	invitationsCollection,
	operatorsCollection,
	revocationsCollection,
} from './collections';

export const LOCK_COLLECTION = '_operatorLock';
export const LOCK_ID = 'writes';

export interface LockDocument {
	_id: string;
	turn: number;
}

/** The greatest `field` in a collection, 0 when there is none. */
async function highest(db: Db, name: string, field: string): Promise<number> {
	const [top] = await db
		.collection(name)
		.find({}, { readConcern: { level: 'majority' } })
		.sort({ [field]: -1 })
		.limit(1)
		.toArray();
	return top?.[field] ?? 0;
}

export function createHandles(db: Db) {
	return {
		operators: getCollection(db, operatorsCollection),
		invitations: getCollection(db, invitationsCollection),
		revocations: getCollection(db, revocationsCollection),
		lock: db.collection<LockDocument>(LOCK_COLLECTION),
		/** The collections, their indexes and the lock document. */
		async prepare(): Promise<void> {
			await syncCollections(db, [
				operatorsCollection,
				invitationsCollection,
				revocationsCollection,
			]);
			// A lock document written again starts above every turn already stored.
			const turn = Math.max(
				await highest(db, invitationsCollection.name, 'sentTurn'),
				await highest(db, revocationsCollection.name, 'revokedTurn'),
			);
			await db
				.collection<LockDocument>(LOCK_COLLECTION)
				.updateOne(
					{ _id: LOCK_ID },
					{ $setOnInsert: { turn } },
					{ upsert: true, writeConcern: { w: 'majority' } },
				);
		},
	};
}

export type Handles = ReturnType<typeof createHandles>;
