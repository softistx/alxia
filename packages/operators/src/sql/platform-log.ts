import { z } from 'zod';
import {
	type LogEntry,
	type LogEvent,
	type LogFilter,
	type LogPage,
	type LogQuery,
	logEventFields,
} from '../log/event';
import { type NormalizedFilter, normalizeFilter } from '../log/filter';
import { decodeCursor, encodeCursor } from './cursor';
import type { SqlDb, SqlTx } from './db';
import { requireTables } from './require-tables';
import { platformLog as t } from './tables';

/** The append-only platform log: it records and reads, and offers no way to change an entry. */
export interface PlatformLog {
	/** Checks that the table is in the schema; sends no statement. */
	prepare(): Promise<void>;
	/** Appends one entry, in `tx` when given. Await it. */
	record(event: LogEvent, options?: { tx?: SqlTx }): Promise<void>;
	/** Entries newest first, filtered by all the fields given. */
	page(query?: LogQuery): Promise<LogPage>;
}

/** A platform log that also counts what `page` would read. */
export interface CountingPlatformLog extends PlatformLog {
	/** How many entries match, whatever `page` size or cursor. */
	count(filter?: LogFilter): Promise<number>;
}

const stored = z.strictObject({ ...logEventFields, at: z.date() });

type LogRow = Omit<LogEntry, 'target'> & {
	targetType: string;
	targetId: string;
};

const toEntry = ({ targetType, targetId, ...row }: LogRow): LogEntry => ({
	id: row.id,
	actor: row.actor,
	action: row.action,
	target: { type: targetType, id: targetId },
	tenantId: row.tenantId,
	role: row.role,
	at: row.at,
});

function sizeOf(limit = 20): number {
	if (!Number.isInteger(limit) || limit < 1) {
		throw new RangeError(
			`limit must be an integer of at least 1, not ${limit}`,
		);
	}
	return Math.min(limit, 100);
}

/** The conditions of `filter`, one per field it holds. */
function conditions(db: SqlDb, filter: NormalizedFilter) {
	return (['actor', 'action', 'tenantId'] as const).flatMap((field) => {
		const value = filter[field];
		if (value === undefined) return [];
		if (!Array.isArray(value)) return [db.sql`${t[field]} = ${value}`];
		const values = db.sql.join(
			value.map((one) => db.sql`${one}`),
			', ',
		);
		return [db.sql`${t[field]} in (${values})`];
	});
}

const whereAll = (db: SqlDb, parts: ReturnType<typeof conditions>) =>
	parts.length === 0
		? db.sql.raw('')
		: db.sql`where ${db.sql.join(parts, ' and ')}`;

/** One more entry than `size`, newest first, to know whether a page follows. */
function read(
	db: SqlDb,
	filter: NormalizedFilter,
	after: string | null | undefined,
	size: number,
) {
	const where = conditions(db, filter);
	if (after) {
		const from = decodeCursor(after, JSON.stringify(filter));
		where.push(db.sql`(${t.at}, ${t.id}) < (${from.at}, ${from.id})`);
	}
	return db.sql<LogRow>`
		select ${t.id}, ${t.actor}, ${t.action},
			${t.targetType} as "targetType", ${t.targetId} as "targetId",
			${t.tenantId} as "tenantId", ${t.role}, ${t.at}
		from ${t} ${whereAll(db, where)}
		order by ${t.at} desc, ${t.id} desc
		limit ${size + 1}`.all();
}

/** The platform log over the application's global database. */
export function createPlatformLog(options: {
	db: SqlDb;
	clock: () => Date;
}): CountingPlatformLog {
	const { db, clock } = options;
	const prepare = async () => requireTables(db, { platformLog: t });
	return {
		prepare,
		async record(event, { tx = db } = {}) {
			await prepare();
			const { target, ...entry } = stored.parse({
				actor: event.actor,
				action: event.action,
				target: { type: event.target.type, id: event.target.id },
				tenantId: event.tenantId ?? null,
				role: event.role ?? null,
				at: clock(),
			});
			await tx
				.insert(t)
				.values({ ...entry, targetType: target.type, targetId: target.id });
		},
		async count(query = {}) {
			await prepare();
			const filtered = whereAll(db, conditions(db, normalizeFilter(query)));
			const [row] = await db.sql<{ count: string | number }>`
				select count(*) as "count" from ${t} ${filtered}`.all();
			return Number(row?.count);
		},
		async page(query = {}) {
			await prepare();
			const filter = normalizeFilter(query);
			const scope = JSON.stringify(filter);
			const size = sizeOf(query.limit);
			const found = await read(db, filter, query.after, size);
			const items = found.slice(0, size).map(toEntry);
			const last = items.at(-1);
			return {
				items,
				nextCursor:
					found.length > size && last ? encodeCursor(last, scope) : null,
			};
		},
	};
}
