import { verifyStandardWebhook } from '@softistx/janus-webhooks';
import { readBounded } from './body';
import { parseEvent } from './events';
import { secretsOf } from './secrets';
import type {
	ClavixWebhookStatus,
	ClavixWebhooks,
	ClavixWebhooksOptions,
} from './types';

/** Clavix's bodies are a few hundred bytes: a ceiling, not a target. */
const MAX_BYTES = 64 * 1024;
const DEDUPE_TTL_MS = 7 * 24 * 3600 * 1000;
const LEASE_MS = 5 * 60 * 1000;

const isJson = (text: string) => {
	try {
		JSON.parse(text);
		return true;
	} catch {
		return false;
	}
};

/** The headers an answer carries: never cached, and what a 405 or a 503 owes. */
export function answerHeaders(
	status: ClavixWebhookStatus,
): Record<string, string> {
	const headers: Record<string, string> = { 'cache-control': 'no-store' };
	if (status === 405) headers['allow'] = 'POST';
	if (status === 503) headers['retry-after'] = '30';
	return headers;
}

/**
 * The receiver of Clavix's user webhooks (`user.deleted`, `user.disabled`,
 * `user.enabled`, Standard Webhooks): it checks the signature and the size,
 * handles each delivery once, resolves the user in the app and hands the
 * handler a typed event. The app writes only what each event means for it.
 *
 * Answers: 200 on success, a repeat, a skip (an unknown user, a linked-only
 * identity, an event type that is not ours, no handler); 400 for a body that
 * is not an event; 401 for a bad signature or a stale timestamp; 405 for a
 * method other than POST; 413 for a body over `maxBytes`; 500 when `resolve`
 * or a handler throws, and 503 while the same delivery is still being
 * handled: Clavix retries both.
 *
 * ```ts
 * const webhooks = clavixWebhooks({
 *   secretFile: process.env.CLAVIX_WEBHOOK_SECRET_FILE,
 *   dedupe: memoryDedupeStore(),
 *   resolve: (sub) => users.findByPrimarySub(sub),
 *   on: { 'user.deleted': ({ user }) => users.erase(user.id) },
 * });
 * Bun.serve({ fetch: webhooks.handler });
 * ```
 */
export function clavixWebhooks<User>(
	options: ClavixWebhooksOptions<User>,
): ClavixWebhooks {
	const secrets = secretsOf(options);
	const max = options.maxBytes ?? MAX_BYTES;
	const toleranceMs = options.tolerance ?? 300_000;
	const ttl = options.dedupeTtlMs ?? DEDUPE_TTL_MS;
	const lease = options.leaseMs ?? LEASE_MS;
	const { dedupe, resolve, on, order } = options;
	const log = options.onLog ?? (() => undefined);
	const reason = (error: unknown) =>
		error instanceof Error ? error.message : 'unknown';

	/** A `user.disabled` or `user.enabled` older than the last one applied. */
	async function stale(
		sub: string,
		type: string,
		at: Date | undefined,
	): Promise<boolean> {
		if (order === undefined || at === undefined || type === 'user.deleted') {
			return false;
		}
		const last = await order.lastAt(sub);
		return last !== undefined && at.getTime() < last.getTime();
	}

	async function receive(request: Request): Promise<ClavixWebhookStatus> {
		if (request.method !== 'POST') return 405;
		let id = 'unknown';
		try {
			const body = await readBounded(request, max);
			if (body === null) return 413;
			const delivery = verifyStandardWebhook({
				secrets,
				headers: request.headers,
				body,
				toleranceMs,
			});
			// The verifier answers null for a bad signature, a stale timestamp and a
			// body that is not JSON alike: tell the last one apart.
			if (delivery === null) return isJson(body) ? 401 : 400;
			id = delivery.id;
			const parsed = parseEvent(delivery.payload);
			if (parsed.kind === 'malformed') return 400;
			if (parsed.kind === 'ignored') {
				log(`clavix webhook ${parsed.type} ignored`);
				return 200;
			}
			const { event, at } = parsed;
			const handler = on[event.type];
			if (handler === undefined) {
				log(`clavix webhook ${event.type} has no handler, skipped`);
				return 200;
			}
			const claim = await dedupe.claim(id, lease);
			if (claim.status === 'done') return 200;
			if (claim.status === 'processing') return 503;
			try {
				const user = await resolve(event.sub, event);
				if (user === null) {
					log(`clavix webhook ${event.type}: no primary account, skipped`);
				} else if (await stale(event.sub, event.type, at)) {
					log(`clavix webhook ${event.type}: older than the last, skipped`);
				} else {
					await handler({ user, event, id, at });
					if (order !== undefined && at !== undefined) {
						if (event.type !== 'user.deleted') await order.setAt(event.sub, at);
					}
				}
				await dedupe.complete(id, claim.token, ttl);
			} catch (error) {
				await dedupe.release(id, claim.token).catch(() => undefined);
				throw error;
			}
			return 200;
		} catch (error) {
			log(`clavix webhook ${id} failed: ${reason(error)}`);
			return 500;
		}
	}

	return {
		receive,
		async handler(request) {
			const status = await receive(request);
			return new Response(null, { status, headers: answerHeaders(status) });
		},
	};
}
