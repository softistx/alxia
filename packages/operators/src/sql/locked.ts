import type { Store } from '../store/port';
import type { SqlDb, SqlTx } from './db';
import { LOCK_ID } from './handles';
import { platformOperatorLock as lock } from './tables';

const ignore = () => {};

/**
 * The store's `locked`: a transaction that first updates the one lock row, so
 * two of them, in any process, run one after the other; under read committed
 * the second one then reads what the first committed. One process queues its
 * own writes in memory, so that waiting ones hold no connection of the pool
 * `accounts.active` may need.
 */
export function createLocked(db: SqlDb): Store<SqlTx>['locked'] {
	let last: Promise<unknown> = Promise.resolve();
	return <T>(work: (tx: SqlTx, turn: number) => Promise<T>): Promise<T> => {
		const run = last.then(() =>
			db.transaction(
				async (tx) => {
					const [taken] = await tx.sql<{ turn: number }>`
						update ${lock} set turn = turn + 1
						where ${lock.id} = ${LOCK_ID}
						returning turn`;
					if (taken === undefined) {
						throw new Error('alxia-operators: the lock document is missing');
					}
					// The turn orders the committed writes, whatever each server's clock says.
					return work(tx, taken.turn);
				},
				{ isolation: 'read committed', retry: true },
			),
		);
		last = run.then(ignore, ignore);
		return run;
	};
}
