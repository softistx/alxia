import { z } from 'zod';
import { ROLES, type Role } from '../roles';

/** An action is `<noun>.<verb>`, camelCase segments: `tenant.create`, `operator.changeRole`. */
export const ACTION_PATTERN = /^[a-z][A-Za-z]*(\.[a-z][A-Za-z]*)+$/;

/** The longest actor, the issuer and subject of an account. */
const ACTOR_MAX = 600;

/** The limits of a stored entry, but for its id and time. */
export const logEventFields = {
	actor: z.string().min(1).max(ACTOR_MAX),
	action: z.string().max(100).regex(ACTION_PATTERN),
	target: z.strictObject({
		type: z.string().min(1).max(100),
		id: z.string().min(1).max(ACTOR_MAX),
	}),
	tenantId: z.string().min(1).max(200).nullable(),
	role: z.enum(ROLES).nullable(),
};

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

/** One value, or a list: any of them matches, and an empty list filters nothing. */
export type LogFilterValue = string | readonly string[];

/**
 * Which entries: those matching all the fields given. `null` is no filter, as
 * `undefined` is. A list holds 100 distinct values at most, else a `RangeError`;
 * a value that is no string, in a list or not, is a `TypeError`.
 */
export interface LogFilter {
	actor?: LogFilterValue | null;
	action?: LogFilterValue | null;
	tenantId?: LogFilterValue | null;
}

export interface LogQuery extends LogFilter {
	/** `nextCursor` of the page before. */
	after?: string | null;
	/** Entries per page, 20 by default, 100 at most. */
	limit?: number;
}

export interface LogPage {
	items: LogEntry[];
	nextCursor: string | null;
}
