import type { ClientSession, Db, MongoClient } from 'mongodb';
import type { Store } from '../store/port';
import { createHandles } from './handles';
import { invitationRows } from './invitation-rows';
import { createLocked } from './locked';
import { operatorRows } from './operator-rows';

/** The port over the application's global database. */
export function createMongoStore(
	client: MongoClient,
	db: Db,
): Store<ClientSession> {
	const handles = createHandles(db);
	return {
		prepare: handles.prepare,
		locked: createLocked(client, handles.lock),
		...operatorRows(handles),
		...invitationRows(handles),
	};
}
