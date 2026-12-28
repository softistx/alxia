import type { OperatorsPorts } from '../ports';
import type { SqlDb } from './db';
import type { PlatformLog } from './platform-log';

/** What `createOperators` is built on. No port has a default. */
export interface OperatorsOptions extends OperatorsPorts {
	/** The application's global database, with this entry's tables in its schema. */
	db: SqlDb;
	audit: Pick<PlatformLog, 'prepare' | 'record'>;
}
