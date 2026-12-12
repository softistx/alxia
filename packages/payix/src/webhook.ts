import { PayixWebhookError } from './errors';
import type { PayixEvent, PayixEventType } from './types';

const EVENT_TYPES: ReadonlySet<string> = new Set<PayixEventType>([
	'payment_intent.created',
	'payment_intent.processing',
	'payment_intent.succeeded',
	'payment_intent.failed',
	'payment_intent.expired',
	'payment_attempt.failed',
	'refund.created',
	'refund.succeeded',
	'refund.failed',
]);

export interface VerifyPayixWebhookOptions {
	/** The app client's signing secret, the whole `whsec_…` string. */
	readonly secret: string;
	/** The request's headers (a `Headers`, or a plain object with any casing). */
	readonly headers: Headers | Record<string, string | string[] | undefined>;
	/** The raw body, exactly as received (never re-serialised JSON). */
	readonly rawBody: string | Uint8Array;
	/** How far the timestamp may be from the clock, in seconds (default 300). */
	readonly toleranceSeconds?: number;
	/** The clock, in milliseconds (default `Date.now`). */
	readonly now?: () => number;
}

const encoder = new TextEncoder();

function header(
	headers: VerifyPayixWebhookOptions['headers'],
	name: string,
): string | undefined {
	if (headers instanceof Headers) return headers.get(name) ?? undefined;
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() === name)
			return Array.isArray(value) ? value.join(',') : value;
	}
	return undefined;
}

const HEX = /^[0-9a-f]{64}$/i;

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++)
		out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return out;
}

/**
 * Checks a Payix webhook and returns its event. Throws a `PayixWebhookError`
 * (`malformed`, `stale-timestamp`, `invalid-signature`) otherwise. The
 * signature is `v1=<hex HMAC-SHA256 of "${timestamp}.${rawBody}">`, compared in
 * constant time (`crypto.subtle.verify`); a header may carry several `v1=`
 * values (a rotated secret), one valid is enough.
 */
export async function verifyPayixWebhook(
	options: VerifyPayixWebhookOptions,
): Promise<PayixEvent> {
	const {
		secret,
		headers,
		rawBody,
		toleranceSeconds = 300,
		now = Date.now,
	} = options;
	const timestamp = header(headers, 'payix-timestamp');
	const signature = header(headers, 'payix-signature');
	if (!timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) {
		throw new PayixWebhookError(
			'malformed',
			'the Payix-Timestamp or Payix-Signature header is missing or malformed',
		);
	}
	const candidates = signature
		.split(',')
		.map((part) => part.trim())
		.filter((part) => part.startsWith('v1='))
		.map((part) => part.slice(3))
		.filter((hex) => HEX.test(hex));
	if (candidates.length === 0) {
		throw new PayixWebhookError(
			'malformed',
			'the Payix-Signature header holds no v1 signature',
		);
	}
	const body: Uint8Array<ArrayBuffer> =
		typeof rawBody === 'string'
			? encoder.encode(rawBody)
			: new Uint8Array(rawBody);
	const signed = new Uint8Array([...encoder.encode(`${timestamp}.`), ...body]);
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['verify'],
	);
	let valid = false;
	for (const hex of candidates) {
		// Every candidate is checked, so the time does not tell which one matched.
		if (await crypto.subtle.verify('HMAC', key, fromHex(hex), signed))
			valid = true;
	}
	if (!valid)
		throw new PayixWebhookError(
			'invalid-signature',
			'the webhook signature does not match',
		);
	if (Math.abs(now() / 1000 - Number(timestamp)) > toleranceSeconds) {
		throw new PayixWebhookError(
			'stale-timestamp',
			'the webhook timestamp is outside the tolerance',
		);
	}
	let event: unknown;
	try {
		event = JSON.parse(new TextDecoder().decode(body));
	} catch {
		throw new PayixWebhookError('malformed', 'the webhook body is not JSON');
	}
	if (
		typeof event !== 'object' ||
		event === null ||
		typeof (event as PayixEvent).id !== 'string' ||
		!EVENT_TYPES.has((event as PayixEvent).type) ||
		typeof (event as PayixEvent).created !== 'string' ||
		typeof (event as PayixEvent).data !== 'object' ||
		(event as PayixEvent).data === null
	) {
		throw new PayixWebhookError(
			'malformed',
			'the webhook body is not a Payix event',
		);
	}
	return event as PayixEvent;
}
