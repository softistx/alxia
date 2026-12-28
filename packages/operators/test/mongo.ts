import { connectMongo, withTransaction } from '@softistx/mongo';
import {
	createMongoContext,
	createOperators,
} from '../src/mongo/create-operators';
import type { OperatorsOptions } from '../src/mongo/options';
import { createPlatformLog } from '../src/mongo/platform-log';
import { type Backend, harness } from './backend';
import { type Settings, testPorts } from './ports';

const connection = await connectMongo(Bun.env['MONGO_URI'] as string, {
	appName: 'operators-specs',
});
export const client = connection.client;

/** Closes the client the specs share, before the server stops. */
export const closeMongo = (): Promise<void> => connection.close();

let databases = 0;

/** A harness over MongoDB, with its database for the specs of the internals. */
export function setupMongo(patch: Partial<Settings> = {}) {
	databases += 1;
	const db = client.db(`operators_${process.pid}_${databases}`);
	const observed = testPorts();
	const log = createPlatformLog({ db, clock: observed.ports.clock });
	const full = (settings: Settings): OperatorsOptions => ({
		...settings,
		client,
		db,
	});
	const backend: Backend = {
		log,
		create: (settings) => createOperators(full(settings)),
		limits: (settings) => createMongoContext(full(settings)),
		async transaction(settings, work) {
			const context = createMongoContext(full(settings));
			await context.ready();
			await withTransaction(client, (session) => work(context, session));
		},
		storedInvitations: async () =>
			(await db.collection('_operatorInvitations').find().toArray()).map(
				(found) => ({ ...found, endedAt: found['endedAt'] }),
			),
	};
	return { ...harness(backend, observed, log, patch), db };
}
