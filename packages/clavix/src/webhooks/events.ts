import type { ClavixUserEvent, ClavixUserEventType } from './types';

const TYPES: readonly string[] = [
	'user.deleted',
	'user.disabled',
	'user.enabled',
	'user.emailChanged',
	'user.profileUpdated',
	'user.avatarChanged',
	'user.avatarRemoved',
] satisfies ClavixUserEventType[];

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const isType = (type: string): type is ClavixUserEventType =>
	TYPES.includes(type);

/** `user.disabled` and `user.enabled`: the events `order` compares; profile events carry no status. */
export const isStatusEvent = (type: ClavixUserEventType): boolean =>
	type === 'user.disabled' || type === 'user.enabled';

/** The changed field names: the strings of the list, none when it is not one. */
const fieldsOf = (value: unknown): readonly string[] =>
	Array.isArray(value)
		? value.filter((f): f is string => typeof f === 'string')
		: [];

/** What the body of a verified delivery is. */
export type ParsedEvent =
	| {
			readonly kind: 'event';
			readonly event: ClavixUserEvent;
			readonly at: Date | undefined;
	  }
	| { readonly kind: 'ignored'; readonly type: string }
	| { readonly kind: 'malformed' };

/** The instant in the body's `timestamp` (an ISO string or epoch milliseconds). */
function timeOf(value: unknown): Date | undefined {
	const at =
		typeof value === 'number'
			? value
			: typeof value === 'string'
				? Date.parse(value)
				: Number.NaN;
	return Number.isFinite(at) ? new Date(at) : undefined;
}

/**
 * The event in a verified body. A type that is not a user event is `ignored`
 * (Clavix may add types); a user event whose `data` has no `userId` is
 * `malformed`.
 */
export function parseEvent(payload: unknown): ParsedEvent {
	if (!isObject(payload)) return { kind: 'malformed' };
	const { type, data } = payload;
	if (typeof type !== 'string' || type === '') return { kind: 'malformed' };
	if (!isType(type)) return { kind: 'ignored', type };
	if (!isObject(data)) return { kind: 'malformed' };
	const { userId, tenantId, userType } = data;
	if (typeof userId !== 'string' || userId === '' || userId.length > 256) {
		return { kind: 'malformed' };
	}
	return {
		kind: 'event',
		event: {
			type,
			sub: userId,
			tenantId: typeof tenantId === 'string' ? tenantId : undefined,
			userType: typeof userType === 'string' ? userType : undefined,
			fields:
				type === 'user.profileUpdated' ? fieldsOf(data['fields']) : undefined,
		},
		at: timeOf(payload['timestamp']),
	};
}
