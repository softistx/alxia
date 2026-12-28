import type { Operations, TransactionOptions } from '@softistx/sql';

type Writes = 'names' | 'query' | 'sql' | 'insert' | 'update' | 'delete';

/** What the store asks of a transaction: any `Tx` of `@softistx/sql` is one. */
export type SqlTx = Pick<Operations, Writes>;

/** What the store asks of a database: any `Db` of `@softistx/sql` is one. */
export interface SqlDb extends SqlTx {
	transaction<T>(
		fn: (tx: SqlTx) => Promise<T>,
		options?: TransactionOptions,
	): Promise<T>;
}
