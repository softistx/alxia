import type { Store } from '../store/port';
import type { SqlDb, SqlTx } from './db';
import { prepareStore } from './handles';
import { invitationReads } from './invitation-reads';
import { invitationWrites } from './invitation-writes';
import { createLocked } from './locked';
import { operatorRows } from './operator-rows';

/** The port over the application's global database. */
export function createSqlStore(db: SqlDb): Store<SqlTx> {
	return {
		prepare: () => prepareStore(db),
		locked: createLocked(db),
		...operatorRows(db),
		...invitationReads(db),
		...invitationWrites(),
	};
}
