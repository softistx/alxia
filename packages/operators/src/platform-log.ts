import {
	defineCollection,
	getCollection,
	id,
	syncCollections,
} from '@softistx/mongo';
import type { ClientSession, Db } from 'mongodb';
import { z } from 'zod';
import { once } from './once';
import { ROLES, type Role } from './roles';

/** An action is `<noun>.<verb>`, camelCase segments: `tenant.create`, `operator.changeRole`. */
export const ACTION_PATTERN = /^[a-z][A-Za-z]*(\.[a-z][A-Za-z]*)+$/;

/** The longest actor, the issuer and subject of an account. */
const ACTOR_MAX = 600;

/** One thing that was done. Identifiers only: never a name, an address, a token or a value. */
export interface LogEvent {
	actor: string;
	action: `${string}.${string}`;
	target: { type: string; id: string };
	tenantId?: string;
	/** The role given, when the action gives one. */
	role?: Role;
}

export interface LogEntry {
	id: string;
	actor: string;
	action: string;
	target: { type: string; id: string };
	tenantId: string | null;
	role: Role | null;
	at: Date;
}

export interface LogQuery {
	actor?: string;
	action?: string;
	tenantId?: string;
	/** `nextCursor` of the page before. */
	after?: string | null;
	/** Entries per page, 20 by default, 100 at most. */
	limit?: number;
}

export interface LogPage {
	items: LogEntry[];
	nextCursor: string | null;
}

/** The append-only platform log: it records and reads, and offers no way to change an entry. */
export interface PlatformLog {
	/** Creates the collection and its indexes, once. */
	prepare(): Promise<void>;
	/** Appends one entry, in `session`'s transaction when given. Await it. */
	record(event: LogEvent, options?: { session?: ClientSession }): Promise<void>;
	/** Entries newest first, filtered by all the fields given. */
	page(query?: LogQuery): Promise<LogPage>;
}

const logCollection = defineCollection({
	name: '_platformLog',
	schema: z.strictObject({
		_id: id(),
		actor: z.string().min(1).max(ACTOR_MAX),
		action: z.string().max(100).regex(ACTION_PATTERN),
		target: z.strictObject({
			type: z.string().min(1).max(100),
			id: z.string().min(1).max(ACTOR_MAX),
		}),
		tenantId: z.string().min(1).max(200).nullable(),
		role: z.enum(ROLES).nullable(),
		at: z.date(),
	}),
	indexes: [
		{ key: { at: -1, _id: -1 }, name: '_platformLog_at' },
		{ key: { actor: 1, at: -1 }, name: '_platformLog_actor' },
		{ key: { action: 1, at: -1 }, name: '_platformLog_action' },
		{ key: { tenantId: 1, at: -1 }, name: '_platformLog_tenant' },
	],
});

/** The platform log over the application's global database. */
export function createPlatformLog(options: {
	db: Db;
	clock: () => Date;
}): PlatformLog {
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
		async page({ after, limit, actor, action, tenantId } = {}) {
			await prepare();
			const filter = {
				...(actor === undefined ? {} : { actor }),
				...(action === undefined ? {} : { action }),
				...(tenantId === undefined ? {} : { tenantId }),
			};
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
