import { describe, expect, it } from 'bun:test';
import { type Db, type Tx, table, text, uuidPrimaryKey } from '@softistx/sql';
import type { SqlDb, SqlTx } from './db';
import * as operators from './tables';

/** A schema as an application has it: its own tables beside ours. */
const schema = {
	...operators,
	invoices: table({ id: uuidPrimaryKey(), number: text().notNull() }),
};

describe('SqlDb and SqlTx', () => {
	it('take the Db and the Tx of an application without a cast', () => {
		// Checked by the typecheck: these two only compile when they fit.
		const fits = [
			(db: Db<typeof schema>): SqlDb => db,
			(tx: Tx<typeof schema>): SqlTx => tx,
		];
		expect(fits).toHaveLength(2);
	});
});
