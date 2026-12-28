import { z } from 'zod';
import {
	type LogEntry,
	type LogEvent,
	type LogPage,
	type LogQuery,
	logEventFields,
} from '../log/event';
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

/** One more entry than `size`, newest first, to know whether a page follows. */
function read(db: SqlDb, query: LogQuery, scope: string, size: number) {
	const { actor, action, tenantId, after } = query;
	const where = [];
	if (actor !== undefined) where.push(db.sql`${t.actor} = ${actor}`);
	if (action !== undefined) where.push(db.sql`${t.action} = ${action}`);
	if (tenantId !== undefined) where.push(db.sql`${t.tenantId} = ${tenantId}`);
	if (after) {
		const from = decodeCursor(after, scope);
		where.push(db.sql`(${t.at}, ${t.id}) < (${from.at}, ${from.id})`);
	}
	const filtered =
		where.length === 0
			? db.sql.raw('')
			: db.sql`where ${db.sql.join(where, ' and ')}`;
	return db.sql<LogRow>`
		select ${t.id}, ${t.actor}, ${t.action},
			${t.targetType} as "targetType", ${t.targetId} as "targetId",
			${t.tenantId} as "tenantId", ${t.role}, ${t.at}
		from ${t} ${filtered}
		order by ${t.at} desc, ${t.id} desc
		limit ${size + 1}`.all();
}

/** The platform log over the application's global database. */
export function createPlatformLog(options: {
	db: SqlDb;
	clock: () => Date;
}): PlatformLog {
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
		async page(query = {}) {
			await prepare();
			const { actor, action, tenantId } = query;
			const scope = JSON.stringify({ actor, action, tenantId });
			const size = sizeOf(query.limit);
			const found = await read(db, query, scope, size);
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
