import {
	defineCollection,
	getCollection,
	id,
	syncCollections,
} from '@softistx/mongo';
import type { ClientSession, Db } from 'mongodb';
import { z } from 'zod';
import {
	type LogEvent,
	type LogFilter,
	type LogPage,
	type LogQuery,
	logEventFields,
} from '../log/event';
import { normalizeFilter } from '../log/filter';
import { once } from '../once';

/** The append-only platform log: it records and reads, and offers no way to change an entry. */
export interface PlatformLog {
	/** Creates the collection and its indexes, once. */
	prepare(): Promise<void>;
	/** Appends one entry, in `session`'s transaction when given. Await it. */
	record(event: LogEvent, options?: { session?: ClientSession }): Promise<void>;
	/** Entries newest first, filtered by all the fields given. */
	page(query?: LogQuery): Promise<LogPage>;
}

/** A platform log that also counts what `page` would read. */
export interface CountingPlatformLog extends PlatformLog {
	/** How many entries match, whatever `page` size or cursor. */
	count(filter?: LogFilter): Promise<number>;
}

const logCollection = defineCollection({
	name: '_platformLog',
	schema: z.strictObject({ _id: id(), ...logEventFields, at: z.date() }),
	indexes: [
		{ key: { at: -1, _id: -1 }, name: '_platformLog_at' },
		{ key: { actor: 1, at: -1 }, name: '_platformLog_actor' },
		{ key: { action: 1, at: -1 }, name: '_platformLog_action' },
		{ key: { tenantId: 1, at: -1 }, name: '_platformLog_tenant' },
	],
});

const mongoFilter = (filter: LogFilter) =>
	Object.fromEntries(
		Object.entries(normalizeFilter(filter)).map(([field, value]) => [
			field,
			Array.isArray(value) ? { $in: value } : value,
		]),
	);

/** The platform log over the application's global database. */
export function createPlatformLog(options: {
	db: Db;
	clock: () => Date;
}): CountingPlatformLog {
	const { db, clock } = options;
	const entries = getCollection(db, logCollection);
	const prepare = once(async () => {
		await syncCollections(db, [logCollection]);
	});
	return {
		prepare,
		async record(event, { session } = {}) {
			await prepare();
			await entries.withSession(session).create({
				actor: event.actor,
				action: event.action,
				target: { type: event.target.type, id: event.target.id },
				tenantId: event.tenantId ?? null,
				role: event.role ?? null,
				at: clock(),
			});
		},
		async count(query = {}) {
			await prepare();
			return entries.count(mongoFilter(query));
		},
		async page(query = {}) {
			await prepare();
			const { after, limit } = query;
			const filter = mongoFilter(query);
			const found = await entries.paginateByCursor({
				filter,
				orderBy: 'at',
				direction: 'desc',
				scope: JSON.stringify(filter),
				after: after ?? null,
				limit: limit ?? 20,
			});
			return {
				items: found.items.map((entry) => ({
					id: entry.id,
					actor: entry.actor,
					action: entry.action,
					target: { type: entry.target.type, id: entry.target.id },
					tenantId: entry.tenantId,
					role: entry.role,
					at: entry.at,
				})),
				nextCursor: found.nextCursor,
			};
		},
	};
}
