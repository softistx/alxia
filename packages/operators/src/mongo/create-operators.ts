import type { ClientSession } from 'mongodb';
import { type Context, createContext } from '../context';
import { type Operators, operatorsOver } from '../create-operators';
import type { OperatorsOptions } from './options';
import { createMongoStore } from './store';

export function createMongoContext(
	options: OperatorsOptions,
): Context<ClientSession> {
	const { audit } = options;
	return createContext(options, {
		store: createMongoStore(options.client, options.db),
		prepareLog: () => audit.prepare(),
		record: (event, session) => audit.record(event, { session }),
	});
}

export function createOperators(options: OperatorsOptions): Operators {
	return operatorsOver(createMongoContext(options));
}
