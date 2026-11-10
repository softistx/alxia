/** What a limit answers: allowed or not, and, when not, the delay until it would be, in milliseconds. */
export interface FieldDecision {
	readonly allowed: boolean;
	readonly retryAfter: number;
}

/**
 * Where selections are counted: anything that consumes `cost` for `key`.
 * A `@softistx/redis` bound limit (`limit`, from the app's wired Redis
 * handle) fits through `{ consume: (key, cost) => limit.consume({ ip: key },
 * cost) }`; a `@alxia/rate-limit` store, through `limitFromStore`.
 *
 * A limit that takes the cost in one call (as the Redis one does) is the
 * right one for a large limit: `limitFromStore` makes one store call per unit.
 */
export interface FieldLimit {
	consume(key: string, cost: number): FieldDecision | Promise<FieldDecision>;
}

/** A field's rule: a limit, or a limit with `single`, which refuses the field selected more than once in the document. */
export type FieldRule =
	| FieldLimit
	| { readonly limit: FieldLimit; readonly single?: boolean };

export interface FieldRateLimitOptions<Ctx extends object = any> {
	/** The fields to count, by name (at any depth), each with its limit. */
	readonly fields: Readonly<Record<string, FieldRule>>;
	/**
	 * Who is counted, from the context (`ip`, `request`, the app's own);
	 * `undefined` counts nothing. The client's address (`ctx.ip`) by default,
	 * grouped by `ipv6Prefix`. Not required: leave it out to count by address.
	 */
	readonly key?: (ctx: Ctx) => string | undefined | Promise<string | undefined>;
	/**
	 * Count an IPv6 client by its network: the first `ipv6Prefix` bits of the
	 * default key, as `rateLimit`'s option of the same name does (a whole number
	 * from 0 to 128; none by default, so each address counts apart). Goes with
	 * the default key: with a `key` of your own, group the address in it.
	 */
	readonly ipv6Prefix?: number;
	/** The `extensions.code` of the over-limit refusal; `RATE_LIMITED` by default (`TOO_MANY_ATTEMPTS`, say, for a sign-in). */
	readonly code?: string;
}

/** The part of a `@alxia/rate-limit` `RateLimitStore` that `limitFromStore` uses. */
export interface CostlessStore {
	consume(
		key: string,
		policy: { readonly limit: number; readonly windowMs: number },
	):
		| { readonly allowed: boolean; readonly retryAfter: number }
		| Promise<{ readonly allowed: boolean; readonly retryAfter: number }>;
	/** The policy the store counts by itself, when it has one. */
	readonly policy?: { readonly limit: number; readonly windowMs: number };
}
