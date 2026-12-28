import { type Context, createContext } from '../context';
import { type Operators, operatorsOver } from '../create-operators';
import type { SqlTx } from './db';
import type { OperatorsOptions } from './options';
import { createSqlStore } from './store';

export function createSqlContext(options: OperatorsOptions): Context<SqlTx> {
	const { audit } = options;
	return createContext(options, {
		store: createSqlStore(options.db),
		prepareLog: () => audit.prepare(),
		record: (event, tx) => audit.record(event, { tx }),
	});
}

export function createOperators(options: OperatorsOptions): Operators {
	return operatorsOver(createSqlContext(options));
}
