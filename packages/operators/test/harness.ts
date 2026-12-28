import type { Harness } from './backend';
import { closeMongo, setupMongo } from './mongo';
import type { Settings } from './ports';
import { closeSql, setupSql } from './sql';

export type { Harness } from './backend';
export { account } from './ports';

/** Each store the behaviour specs run on. */
export const stores: {
	name: string;
	setup(patch?: Partial<Settings>): Promise<Harness>;
}[] = [
	{ name: 'MongoDB', setup: async (patch) => setupMongo(patch) },
	{ name: 'PostgreSQL', setup: setupSql },
];

/** Releases what the specs share, before the MongoDB server stops. */
export async function closeTestClient(): Promise<void> {
	await closeSql();
	await closeMongo();
}
