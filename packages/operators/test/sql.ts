import { createTestDatabases } from '@softistx/sql/testing';
import { createOperators, createSqlContext } from '../src/sql/create-operators';
import type { OperatorsOptions } from '../src/sql/options';
import { createPlatformLog } from '../src/sql/platform-log';
import * as schema from '../src/sql/tables';
import { type Backend, harness } from './backend';
import { type Settings, testPorts } from './ports';

/** The pool of each database, small so that the specs can outnumber it. */
export const POOL = 4;

const make = () => createTestDatabases({ schema, max: POOL });
let server: ReturnType<typeof make> | undefined;
const made: Awaited<ReturnType<Awaited<ReturnType<typeof make>>['create']>>[] =
	[];

async function database() {
	server ??= make();
	const databases = await server;
	if (!databases.available) {
		// Never skipped: a store that is not tested is not supported.
		throw new Error(
			'PostgreSQL is unreachable: start one and set SQL_TEST_URL to it',
		);
	}
	const one = await databases.create();
	made.push(one);
	return one;
}

/** Drops the databases the specs made. */
export async function closeSql(): Promise<void> {
	for (const one of made.splice(0)) await one.drop();
}

/** A harness over PostgreSQL, with its database for the specs of the store. */
export async function setupSql(patch: Partial<Settings> = {}) {
	const { db, url } = await database();
	const observed = testPorts();
	const log = createPlatformLog({ db, clock: observed.ports.clock });
	const full = (settings: Settings): OperatorsOptions => ({
		...settings,
		db,
	});
	const backend: Backend = {
		log,
		create: (settings) => createOperators(full(settings)),
		limits: (settings) => createSqlContext(full(settings)),
		async transaction(settings, work) {
			const context = createSqlContext(full(settings));
			await context.ready();
			await db.transaction((tx) => work(context, tx));
		},
		storedInvitations: () =>
			db.query<{ endedAt: unknown }>(
				'select *, ended_at as "endedAt" from platform_operator_invitations',
			),
	};
	return { ...harness(backend, observed, log, patch), db, url };
}
