import type {
	ClavixUserEvent,
	ClavixWebhookHandler,
	ClavixWebhookStatus,
	DedupeStore,
	StatusOrderStore,
} from './types';

/** The data a delivery needs, none of it per request. */
export interface DeliverContext<User> {
	readonly dedupe: DedupeStore;
	readonly order: StatusOrderStore | undefined;
	readonly resolve: (
		sub: string,
		event: ClavixUserEvent,
	) => Promise<User | null> | User | null;
	readonly on: {
		readonly [type in ClavixUserEvent['type']]?: ClavixWebhookHandler<User>;
	};
	/** How long a handled id is remembered. */
	readonly ttl: number;
	/** How long a claim (an id's or a user's) is held by a running call. */
	readonly leaseMs: number;
	readonly log: (message: string) => void;
}

export interface Delivery {
	readonly id: string;
	readonly event: ClavixUserEvent;
	readonly at: Date | undefined;
}

/** The key of a user's lease, apart from every webhook id (which never holds a NUL). */
const userKey = (sub: string) => `\0user:${sub}`;

/** Only a `user.disabled` or `user.enabled` with a time is ordered. */
const ordered = (event: ClavixUserEvent, at: Date | undefined) =>
	at !== undefined && event.type !== 'user.deleted';

async function apply<User>(
	ctx: DeliverContext<User>,
	{ id, event, at }: Delivery,
	handler: ClavixWebhookHandler<User>,
): Promise<void> {
	const user = await ctx.resolve(event.sub, event);
	if (user === null) {
		ctx.log(`clavix webhook ${event.type}: no primary account, skipped`);
		return;
	}
	if (ctx.order !== undefined && at !== undefined && ordered(event, at)) {
		const last = await ctx.order.lastAt(event.sub);
		if (last !== undefined && at.getTime() < last.getTime()) {
			ctx.log(`clavix webhook ${event.type}: older than the last, skipped`);
			return;
		}
	}
	await handler({ user, event, id, at });
	if (ctx.order !== undefined && at !== undefined && ordered(event, at)) {
		await ctx.order.setAt(event.sub, at);
	}
}

/**
 * Handles one verified delivery once: claims its id, and, when the delivery is
 * ordered, holds the user's lease around the stale check, the handler and the
 * order write, so two deliveries for one user (two ids) never interleave.
 * Answers 200 or 503; a throw is the caller's 500, after the claims are freed.
 */
export async function deliver<User>(
	ctx: DeliverContext<User>,
	delivery: Delivery,
): Promise<ClavixWebhookStatus> {
	const handler = ctx.on[delivery.event.type];
	if (handler === undefined) {
		ctx.log(`clavix webhook ${delivery.event.type} has no handler, skipped`);
		return 200;
	}
	const claim = await ctx.dedupe.claim(delivery.id, ctx.leaseMs);
	if (claim.status === 'done') return 200;
	if (claim.status === 'processing') return 503;
	const free = (key: string, token: string) =>
		ctx.dedupe.release(key, token).catch(() => undefined);
	try {
		if (ctx.order !== undefined && ordered(delivery.event, delivery.at)) {
			const key = userKey(delivery.event.sub);
			const lease = await ctx.dedupe.claim(key, ctx.leaseMs);
			if (lease.status !== 'new') {
				await free(delivery.id, claim.token);
				return 503;
			}
			try {
				await apply(ctx, delivery, handler);
			} finally {
				await free(key, lease.token);
			}
		} else {
			await apply(ctx, delivery, handler);
		}
		await ctx.dedupe.complete(delivery.id, claim.token, ctx.ttl);
		return 200;
	} catch (error) {
		await free(delivery.id, claim.token);
		throw error;
	}
}
