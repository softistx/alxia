/** The user events of a Clavix tenant the receiver hands to the app. */
export type ClavixUserEventType =
	| 'user.deleted'
	| 'user.disabled'
	| 'user.enabled';

/** A verified, parsed user event: ids only, never an e-mail address. */
export interface ClavixUserEvent {
	readonly type: ClavixUserEventType;
	/** The Clavix user id: the `sub` of the user's tokens. */
	readonly sub: string;
	/** Clavix's own tenant id, when the event carries one. */
	readonly tenantId: string | undefined;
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

/**
 * Where the ids of handled deliveries are kept, shared by every instance.
 * Delivery is at least once: a retry of an event already handled is answered
 * 200 without running the handler.
 *
 * `claim` is atomic (one handler per id, even for two concurrent retries):
 * `new` when this call owns the id for `leaseMs`, `processing` while another
 * call owns it, `done` once `complete` ran. `release` frees a claim after a
 * failure, so the retry runs the handler again. In Redis, `claim` is
 * `SET key 1 NX PX leaseMs`, `complete` a `SET … PX ttlMs` and `release` a
 * `DEL`.
 */
export interface DedupeStore {
	claim(id: string, leaseMs: number): Promise<'new' | 'processing' | 'done'>;
	complete(id: string, ttlMs: number): Promise<void>;
	release(id: string): Promise<void>;
}

export interface ClavixWebhooksOptions<User> {
	/**
	 * The `whsec_` signing secret, or both of them while Clavix rolls it. Give
	 * this or `secretFile`.
	 */
	readonly secret?: string | readonly string[] | undefined;
	/**
	 * A file holding the secret (or both, separated by white space). Read once,
	 * at construction, and refused when it is missing, empty or readable by group
	 * or others, as `@softistx/alxia-clavix/env` refuses a `*_FILE`.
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
	/** What each event means for the app. An event with no handler is skipped. */
	readonly on: {
		readonly 'user.deleted'?: ClavixWebhookHandler<User>;
		readonly 'user.disabled'?: ClavixWebhookHandler<User>;
		readonly 'user.enabled'?: ClavixWebhookHandler<User>;
	};
	/** How long a handled id is remembered (default 7 days, longer than Clavix retries). */
	readonly dedupeTtlMs?: number;
	/** How long a running handler holds its id (default 5 minutes). */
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
