import { describe, expect, test } from 'bun:test';
import { createPayixClient } from './client';
import { PayixError } from './errors';

type Seen = { url: string; init: RequestInit };

function fake(status: number, body: unknown) {
	const seen: Seen[] = [];
	const fetcher = (async (url: string, init: RequestInit) => {
		seen.push({ url, init });
		return new Response(
			typeof body === 'string' ? body : JSON.stringify(body),
			{ status },
		);
	}) as unknown as typeof fetch;
	return { seen, fetcher };
}

const make = (fetcher: typeof fetch) =>
	createPayixClient({
		baseUrl: 'https://pay.example.com/',
		tokenSource: async () => 'tok_1',
		fetch: fetcher,
	});

describe('createPayixClient', () => {
	test('createPaymentIntent posts with the bearer, the idempotency key and XAF by default', async () => {
		const { seen, fetcher } = fake(201, {
			id: 'i1',
			checkoutUrl: 'https://pay.example.com/checkout/i1',
		});
		const intent = await make(fetcher).createPaymentIntent(
			{ amount: 5000, reference: 'order-1' },
			{ idempotencyKey: 'k1' },
		);
		expect(intent.checkoutUrl).toBe('https://pay.example.com/checkout/i1');
		const call = seen[0] as Seen;
		expect(call.url).toBe('https://pay.example.com/v1/payment-intents');
		expect(call.init.method).toBe('POST');
		const headers = call.init.headers as Record<string, string>;
		expect(headers['authorization']).toBe('Bearer tok_1');
		expect(headers['idempotency-key']).toBe('k1');
		expect(JSON.parse(call.init.body as string)).toEqual({
			currency: 'XAF',
			amount: 5000,
			reference: 'order-1',
		});
	});

	test('an empty idempotency key is refused before any request', async () => {
		const { seen, fetcher } = fake(201, {});
		await expect(
			make(fetcher).createPaymentIntent(
				{ amount: 1, reference: 'r' },
				{ idempotencyKey: ' ' },
			),
		).rejects.toBeInstanceOf(PayixError);
		expect(seen).toHaveLength(0);
	});

	test('getPaymentIntent reads the detail without a body or a key', async () => {
		const { seen, fetcher } = fake(200, {
			intent: { id: 'a/b' },
			attempts: [],
			refunds: [],
			proof: null,
		});
		await make(fetcher).getPaymentIntent('a/b');
		const call = seen[0] as Seen;
		expect(call.url).toBe('https://pay.example.com/v1/payment-intents/a%2Fb');
		expect(call.init.method).toBe('GET');
		expect(call.init.body).toBeUndefined();
		expect(
			(call.init.headers as Record<string, string>)['idempotency-key'],
		).toBeUndefined();
	});

	test('refundPayment posts the amount and the reason with its key', async () => {
		const { seen, fetcher } = fake(201, {
			refund: { id: 'r1', status: 'pending' },
			note: null,
		});
		const out = await make(fetcher).refundPayment(
			'i1',
			{ amount: 1000, reason: 'duplicate' },
			{ idempotencyKey: 'k2' },
		);
		expect(out.refund.id).toBe('r1');
		const call = seen[0] as Seen;
		expect(call.url).toBe(
			'https://pay.example.com/v1/payment-intents/i1/refunds',
		);
		expect(
			(call.init.headers as Record<string, string>)['idempotency-key'],
		).toBe('k2');
		expect(JSON.parse(call.init.body as string)).toEqual({
			amount: 1000,
			reason: 'duplicate',
		});
	});

	test('an API refusal becomes a PayixError with status and code', async () => {
		const { fetcher } = fake(409, {
			error: { code: 'idempotency-conflict', message: 'different request' },
		});
		const error = await make(fetcher)
			.createPaymentIntent(
				{ amount: 1, reference: 'r' },
				{ idempotencyKey: 'k' },
			)
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(PayixError);
		expect((error as PayixError).status).toBe(409);
		expect((error as PayixError).code).toBe('idempotency-conflict');
		expect((error as PayixError).message).toBe('different request');
	});

	test('a non-JSON failure keeps the status and an unexpected-response code', async () => {
		const { fetcher } = fake(502, 'bad gateway');
		const error = (await make(fetcher)
			.getPaymentIntent('i1')
			.catch((e: unknown) => e)) as PayixError;
		expect(error.status).toBe(502);
		expect(error.code).toBe('unexpected-response');
	});

	test('a network failure is a PayixError with status 0', async () => {
		const failing = (async () => {
			throw new Error('boom');
		}) as unknown as typeof fetch;
		const error = (await make(failing)
			.getPaymentIntent('i1')
			.catch((e: unknown) => e)) as PayixError;
		expect(error.status).toBe(0);
		expect(error.code).toBe('network');
	});
});
