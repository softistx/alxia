import type { Membership } from './types';

/** What a spec can answer: `undefined` reads as "not a member". */
type Answer<M> = M | null | false | undefined;

/**
 * A `Membership` built from something simple to write in a spec: a function
 * (sync or async) or a map from tenant id to what that tenant answers. An
 * `undefined` answer, such as a missing key or an optional chain, becomes
 * `null` (not a member). `Membership` itself is unchanged.
 *
 * @example
 * membershipOf({ org1: 'admin' }); // anyone is an admin of org1, of nothing else
 * membershipOf((tenantId, accountId) => roles.get(`${tenantId}:${accountId}`));
 */
export function membershipOf<M = true>(
	source:
		| ((tenantId: string, accountId: string) => Answer<M> | Promise<Answer<M>>)
		| Readonly<Record<string, Answer<M>>>,
): Membership<M> {
	if (typeof source === 'function') {
		return async (tenantId, accountId) =>
			(await source(tenantId, accountId)) ?? null;
	}
	return async (tenantId) =>
		Object.hasOwn(source, tenantId) ? (source[tenantId] ?? null) : null;
}
