/** The user events of a Clavix tenant the receiver hands to the app. */
export type ClavixUserEventType =
	| 'user.deleted'
	| 'user.disabled'
	| 'user.enabled'
	| 'user.emailChanged'
	| 'user.profileUpdated'
	| 'user.avatarChanged'
	| 'user.avatarRemoved';

/** A verified, parsed user event: ids only, never an e-mail address. */
export interface ClavixUserEvent {
	readonly type: ClavixUserEventType;
	/** The Clavix user id: the `sub` of the user's tokens. */
	readonly sub: string;
	/** Clavix's own tenant id, when the event carries one. */
	readonly tenantId: string | undefined;
	/** Clavix's kind of user (`data.userType`), when the event carries one. */
	readonly userType: string | undefined;
	/**
	 * The names of the profile fields that changed: set on `user.profileUpdated`
	 * only (an empty list when the body has none), `undefined` on every other
	 * event.
	 */
	readonly fields?: readonly string[] | undefined;
}

/** What a handler is given. */
export interface ClavixWebhookCall<User> {
	/** The app's user the event is about, as `resolve` answered it. */
	readonly user: User;
	readonly event: ClavixUserEvent;
	/** The `webhook-id`: the same on every delivery of one event. */
	readonly id: string;
	/**
	 * When the event happened, from the body's `timestamp`; `undefined` when
	 * absent or unreadable. Never the `webhook-timestamp` header, which is
	 * signed again at every attempt: order a `user.disabled` against a
	 * `user.enabled` with this.
	 */
	readonly at: Date | undefined;
}

export type ClavixWebhookHandler<User> = (
	call: ClavixWebhookCall<User>,
) => void | Promise<void>;

/** What `DedupeStore.claim` answers. */
export type DedupeClaim =
	/** This call owns the id until `leaseMs` pass; `token` proves it. */
	| { readonly status: 'new'; readonly token: string }
	/** Another call owns the id and is still handling it. */
	| { readonly status: 'processing' }
	/** The id was handled. */
	| { readonly status: 'done' };

/**
 * Where the ids of handled deliveries are kept, shared by every instance.
 * Delivery is at least once: a retry of an event already handled is answered
 * 200 without running the handler.
 *
 * `claim` is atomic (one handler per id, even for two concurrent retries) and
 * hands the owner a `token`. `complete` and `release` act only while that
 * token still owns the id: a handler that outlived its lease cannot free or
 * finish the claim of the call that took over. `release` frees a claim after
 * a failure, so the retry runs the handler again. `redisWebhookDedupeStore`
 * of `@softistx/alxia-redis` is the shared implementation.
 */
export interface DedupeStore {
	claim(id: string, leaseMs: number): Promise<DedupeClaim>;
	complete(id: string, token: string, ttlMs: number): Promise<void>;
	release(id: string, token: string): Promise<void>;
}

/**
 * The instant of the last `user.disabled` or `user.enabled` applied to each
 * user, so a delivery that arrives late cannot undo a newer one. Optional;
 * `redisWebhookStatusOrderStore` of `@softistx/alxia-redis` is the shared
 * implementation.
 *
 * A handled `user.deleted` is recorded as `setAt(sub, DELETED_AT)`, the latest
 * instant a `Date` can hold: nothing is later, so every status event of that
 * user that follows is stale. A store must keep instants as epoch
 * milliseconds (or a `Date`), compare them numerically and hold `DELETED_AT`
 * (year 275760): ISO strings (`+275760-…` sorts below `2026-…`) and date
 * types capped at year 9999 do not qualify. Both shipped stores do.
 */
export interface StatusOrderStore {
	lastAt(sub: string): Promise<Date | undefined>;
	/** Records `at` unless a later instant is already kept. */
	setAt(sub: string, at: Date): Promise<void>;
}

export interface ClavixWebhooksOptions<User> {
	/**
	 * The `whsec_` signing secret, or both of them while Clavix rolls it. Give
	 * this or `secretFile`.
	 */
	readonly secret?: string | readonly string[] | undefined;
	/**
	 * A file holding the secret (or both, separated by white space). Read when
	 * the first request arrives, then kept, so an app starts before the file
	 * exists. While it is missing, empty or a directory the answer is a 503 with
	 * `retry-after` (Clavix retries) and the next request reads it again. A file
	 * that is there but readable by group or others, or holds a malformed secret,
	 * is a 500 with a log line, as `@softistx/alxia-clavix/env` refuses a `*_FILE`.
	 */
	readonly secretFile?: string | undefined;
	/** How old or new a signed timestamp may be, in milliseconds (default 300000). */
	readonly tolerance?: number;
	/** The largest body accepted, in bytes (default 65536): a longer one is a 413. */
	readonly maxBytes?: number;
	/** Where the handled ids are kept: `memoryDedupeStore()` for a spec or one instance. */
	readonly dedupe: DedupeStore;
	/**
	 * The app's user whose primary Clavix identity is `sub`, or `null`. Answer
	 * `null` for an unknown user and for a `sub` that is only a linked,
	 * non-primary identity of a user: the receiver then answers 200 and skips,
	 * so deleting a test account someone had linked never erases the user.
	 * It throws when its store is down: the answer is a 500 and Clavix retries.
	 */
	readonly resolve: (
		sub: string,
		event: ClavixUserEvent,
	) => Promise<User | null> | User | null;
	/**
	 * Called on a `user.deleted` whose `sub` `resolve` answered `null` for: the
	 * identity is not the primary one of any account (it is only linked to one),
	 * so remove the link here and leave the account alone. It runs inside the
	 * delivery's dedupe claim and, with `order`, the user's lease; a throw is a
	 * 500 and Clavix retries. `resolve` stays a pure lookup.
	 */
	readonly unlinked?: (event: ClavixUserEvent) => Promise<void> | void;
	/** What each event means for the app. An event with no handler is skipped. */
	readonly on: {
		readonly 'user.deleted'?: ClavixWebhookHandler<User>;
		readonly 'user.disabled'?: ClavixWebhookHandler<User>;
		readonly 'user.enabled'?: ClavixWebhookHandler<User>;
		/**
		 * The user's e-mail changed. The body carries ids only: read the new
		 * address and `emailVerified` with `clavixMachine`'s `user({ id })`.
		 */
		readonly 'user.emailChanged'?: ClavixWebhookHandler<User>;
		readonly 'user.profileUpdated'?: ClavixWebhookHandler<User>;
		readonly 'user.avatarChanged'?: ClavixWebhookHandler<User>;
		readonly 'user.avatarRemoved'?: ClavixWebhookHandler<User>;
	};
	/**
	 * With a store, a `user.disabled` or `user.enabled` whose body `timestamp`
	 * is older than the last one applied to the same user is skipped with a 200
	 * and `on` is not called; one with no valid `timestamp` is a 400. A handled
	 * `user.deleted` is terminal: every status event after it is skipped.
	 * Without one, deliveries are applied as they come
	 * and `call.at` is for the app to compare. Every event of one user
	 * (`user.deleted` too) is serialised by a lease in `dedupe` (a 503 for the one that waits), so with
	 * several instances `dedupe` must be shared by all of them.
	 */
	readonly order?: StatusOrderStore;
	/** How long a handled id is remembered (default 7 days, longer than Clavix retries). */
	readonly dedupeTtlMs?: number;
	/**
	 * How long a running handler holds its id, and with `order` its user
	 * (default 5 minutes). Keep it above the slowest handler: past it, two
	 * deliveries for one user can overlap (no abort or renewal yet).
	 */
	readonly leaseMs?: number;
	/** Told of a failure, a skip or an ignored type; never given a secret or a body. */
	readonly onLog?: (message: string) => void;
}

/** What the receiver did with a delivery, as the status it answers. */
export type ClavixWebhookStatus = 200 | 400 | 401 | 405 | 413 | 500 | 503;

export interface ClavixWebhooks {
	/** The framework-agnostic handler: a `Request` in, a `Response` out. */
	readonly handler: (request: Request) => Promise<Response>;
	/** The same, as the status alone, for a framework that builds its own reply. */
	readonly receive: (request: Request) => Promise<ClavixWebhookStatus>;
}
