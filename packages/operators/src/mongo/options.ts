import type { Db, MongoClient } from 'mongodb';
import type { OperatorsPorts } from '../ports';
import type { PlatformLog } from './platform-log';

/** What `createOperators` is built on. No port has a default. */
export interface OperatorsOptions extends OperatorsPorts {
	/** The client of `db`, on a replica set: role writes run in a transaction. */
	client: MongoClient;
	/** The application's global database, never a tenant's. */
	db: Db;
	audit: Pick<PlatformLog, 'prepare' | 'record'>;
}
