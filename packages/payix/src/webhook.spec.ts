import { describe, expect, test } from 'bun:test';
import type { PayixWebhookError } from './errors';
import { verifyPayixWebhook } from './webhook';

const SECRET = 'whsec_test_secret';
const TS = '1700000000';
const BODY =
	'{"id":"evt_1","type":"payment_intent.succeeded","created":"2023-11-14T22:13:20.000Z","data":{"amount":5000}}';
const NOW = () => 1_700_000_000_000;

async function sign(
	secret: string,
	timestamp: string,
	body: string,
): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	);
	const mac = new Uint8Array(
		await crypto.subtle.sign(
			'HMAC',
			key,
			new TextEncoder().encode(`${timestamp}.${body}`),
		),
	);
	return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const reason = async (promise: Promise<unknown>) =>
	((await promise.catch((e: unknown) => e)) as PayixWebhookError).reason;

describe('verifyPayixWebhook', () => {
	test('the published test vector matches', async () => {
		const body =
			'{"id":"evt_1","type":"payment_intent.succeeded","data":{"amount":5000}}';
		expect(await sign(SECRET, TS, body)).toBe(
			'20aa5eb37b6f706ddbfcb77a04e212740703f6ae8c7886f4bf213ba403e52413',
		);
	});

	test('a valid webhook returns the typed event', async () => {
		const headers = new Headers({
			'payix-timestamp': TS,
			'payix-signature': `v1=${await sign(SECRET, TS, BODY)}`,
		});
		const event = await verifyPayixWebhook({
			secret: SECRET,
			headers,
			rawBody: BODY,
			now: NOW,
		});
		expect(event.type).toBe('payment_intent.succeeded');
		expect(event.id).toBe('evt_1');
	});

	test('plain header objects of any casing and a byte body work', async () => {
		const headers = {
			'Payix-Timestamp': TS,
			'Payix-Signature': `v1=${await sign(SECRET, TS, BODY)}`,
		};
		const event = await verifyPayixWebhook({
			secret: SECRET,
			headers,
			rawBody: new TextEncoder().encode(BODY),
			now: NOW,
		});
		expect(event.id).toBe('evt_1');
	});

	test('a tampered body is refused', async () => {
		const headers = {
			'payix-timestamp': TS,
			'payix-signature': `v1=${await sign(SECRET, TS, BODY)}`,
		};
		expect(
			await reason(
				verifyPayixWebhook({
					secret: SECRET,
					headers,
					rawBody: BODY.replace('5000', '9000'),
					now: NOW,
				}),
			),
		).toBe('invalid-signature');
	});

	test('a wrong secret is refused', async () => {
		const headers = {
			'payix-timestamp': TS,
			'payix-signature': `v1=${await sign(SECRET, TS, BODY)}`,
		};
		expect(
			await reason(
				verifyPayixWebhook({
					secret: 'whsec_other',
					headers,
					rawBody: BODY,
					now: NOW,
				}),
			),
		).toBe('invalid-signature');
	});

	test('a stale timestamp is refused, a custom tolerance accepts it', async () => {
		const headers = {
			'payix-timestamp': TS,
			'payix-signature': `v1=${await sign(SECRET, TS, BODY)}`,
		};
		const late = () => 1_700_000_000_000 + 301_000;
		expect(
			await reason(
				verifyPayixWebhook({
					secret: SECRET,
					headers,
					rawBody: BODY,
					now: late,
				}),
			),
		).toBe('stale-timestamp');
		const event = await verifyPayixWebhook({
			secret: SECRET,
			headers,
			rawBody: BODY,
			now: late,
			toleranceSeconds: 600,
		});
		expect(event.id).toBe('evt_1');
	});

	test('several v1 values: one valid is enough', async () => {
		const good = await sign(SECRET, TS, BODY);
		const old = await sign('whsec_old', TS, BODY);
		const headers = {
			'payix-timestamp': TS,
			'payix-signature': `v1=${old}, v1=${good}`,
		};
		expect(
			(
				await verifyPayixWebhook({
					secret: SECRET,
					headers,
					rawBody: BODY,
					now: NOW,
				})
			).id,
		).toBe('evt_1');
	});

	test('missing or malformed headers are malformed', async () => {
		expect(
			await reason(
				verifyPayixWebhook({
					secret: SECRET,
					headers: {},
					rawBody: BODY,
					now: NOW,
				}),
			),
		).toBe('malformed');
		expect(
			await reason(
				verifyPayixWebhook({
					secret: SECRET,
					headers: { 'payix-timestamp': TS, 'payix-signature': 'v2=abc' },
					rawBody: BODY,
					now: NOW,
				}),
			),
		).toBe('malformed');
	});

	test('a signed body that is not an event is malformed', async () => {
		const body = '{"hello":"world"}';
		const headers = {
			'payix-timestamp': TS,
			'payix-signature': `v1=${await sign(SECRET, TS, body)}`,
		};
		expect(
			await reason(
				verifyPayixWebhook({
					secret: SECRET,
					headers,
					rawBody: body,
					now: NOW,
				}),
			),
		).toBe('malformed');
	});
});
