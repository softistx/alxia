import { describe, expect, test } from 'bun:test';
import { mintWebhookSecret } from '@softistx/janus-webhooks';
import { memoryDedupeStore } from './dedupe';
import { DELETED_AT, memoryStatusOrderStore } from './order';
import type { DedupeStore, StatusOrderStore } from './types';
import { clavixWebhooks } from './webhooks';

const secret = mintWebhookSecret();

async function post(
	type: string,
	timestamp: string | undefined,
	id = `msg_${crypto.randomUUID()}`,
): Promise<Request> {
	const body = JSON.stringify({
		type,
		...(timestamp === undefined ? {} : { timestamp }),
		data: { tenantId: 't1', userId: 'sub-1', userType: 'standard' },
	});
	const stamp = Math.floor(Date.now() / 1000);
	const key = await crypto.subtle.importKey(
		'raw',
		Buffer.from(secret.slice('whsec_'.length), 'base64'),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	);
	const mac = await crypto.subtle.sign(
		'HMAC',
		key,
		new TextEncoder().encode(`${id}.${stamp}.${body}`),
	);
	return new Request('https://app.example/webhooks/clavix', {
		method: 'POST',
		headers: {
			'webhook-id': id,
			'webhook-timestamp': String(stamp),
			'webhook-signature': `v1,${Buffer.from(mac).toString('base64')}`,
		},
		body,
	});
}

function receiver(dedupe: DedupeStore = memoryDedupeStore()) {
	const applied: string[] = [];
	const logs: string[] = [];
	const webhooks = clavixWebhooks({
		secret,
		dedupe,
		order: memoryStatusOrderStore(),
		resolve: () => ({ id: 'u1' }),
		on: {
			'user.deleted': () => void applied.push('deleted'),
			'user.disabled': () => void applied.push('disabled'),
			'user.enabled': () => void applied.push('enabled'),
		},
		onLog: (message) => void logs.push(message),
	});
	return { webhooks, applied, logs };
}

describe('a status event without a timestamp, with order', () => {
	test('is a 400 with a log for disabled and enabled, and not for a deletion', async () => {
		const { webhooks, applied, logs } = receiver();
		expect(await webhooks.receive(await post('user.disabled', undefined))).toBe(
			400,
		);
		expect(
			await webhooks.receive(await post('user.enabled', 'not a date')),
		).toBe(400);
		expect(logs.join()).toMatch(/user\.disabled: no valid timestamp/);
		expect(await webhooks.receive(await post('user.deleted', undefined))).toBe(
			200,
		);
		expect(applied).toEqual(['deleted']);
	});
});

describe('a deletion is terminal', () => {
	test('deleted then a late enabled or disabled: skipped with a 200', async () => {
		const { webhooks, applied } = receiver();
		await webhooks.receive(await post('user.disabled', '2026-12-01T10:00:00Z'));
		await webhooks.receive(await post('user.deleted', '2026-12-01T10:05:00Z'));
		expect(
			await webhooks.receive(
				await post('user.enabled', '2999-01-01T00:00:00Z'),
			),
		).toBe(200);
		expect(
			await webhooks.receive(
				await post('user.disabled', '2026-12-01T11:00:00Z'),
			),
		).toBe(200);
		expect(applied).toEqual(['disabled', 'deleted']);
	});

	test('a custom store that keeps epoch milliseconds skips a late status event after a deletion', async () => {
		const kept = new Map<string, number>();
		const order: StatusOrderStore = {
			lastAt: async (sub) => {
				const at = kept.get(sub);
				return at === undefined ? undefined : new Date(at);
			},
			setAt: async (sub, at) => {
				const now = kept.get(sub);
				if (now === undefined || now < at.getTime())
					kept.set(sub, at.getTime());
			},
		};
		const applied: string[] = [];
		const webhooks = clavixWebhooks({
			secret,
			dedupe: memoryDedupeStore(),
			order,
			resolve: () => ({ id: 'u1' }),
			on: {
				'user.deleted': () => void applied.push('deleted'),
				'user.enabled': () => void applied.push('enabled'),
			},
		});
		await webhooks.receive(await post('user.deleted', '2026-12-01T10:00:00Z'));
		await webhooks.receive(await post('user.enabled', '2026-12-01T11:00:00Z'));
		expect(applied).toEqual(['deleted']);
		expect(kept.get('sub-1')).toBe(DELETED_AT.getTime());
	});

	test('the memory store keeps the deletion over any later instant', async () => {
		const store = memoryStatusOrderStore();
		await store.setAt('s', DELETED_AT);
		await store.setAt('s', new Date('2999-01-01T00:00:00Z'));
		expect((await store.lastAt('s'))?.getTime()).toBe(DELETED_AT.getTime());
	});
});

describe('the order store', () => {
	test('enabled then a stale disabled: the stale one is skipped with a 200', async () => {
		const { webhooks, applied } = receiver();
		expect(
			await webhooks.receive(
				await post('user.enabled', '2026-12-01T10:05:00Z'),
			),
		).toBe(200);
		expect(
			await webhooks.receive(
				await post('user.disabled', '2026-12-01T10:00:00Z'),
			),
		).toBe(200);
		expect(applied).toEqual(['enabled']);
	});

	test('a newer one is applied, and a deletion is never held back', async () => {
		const { webhooks, applied } = receiver();
		await webhooks.receive(await post('user.disabled', '2026-12-01T10:00:00Z'));
		await webhooks.receive(await post('user.enabled', '2026-12-01T10:05:00Z'));
		await webhooks.receive(await post('user.deleted', '2026-12-01T09:00:00Z'));
		expect(applied).toEqual(['disabled', 'enabled', 'deleted']);
	});

	test('a skipped delivery is still recorded as handled', async () => {
		const { webhooks, applied } = receiver();
		await webhooks.receive(await post('user.enabled', '2026-12-01T10:05:00Z'));
		const stale = await post('user.disabled', '2026-12-01T10:00:00Z', 'msg_x');
		expect(await webhooks.receive(stale.clone())).toBe(200);
		expect(await webhooks.receive(stale)).toBe(200);
		expect(applied).toEqual(['enabled']);
	});
});

describe('the lease', () => {
	test('a throwing claim is a 500 and runs no handler', async () => {
		const store = memoryDedupeStore();
		const { webhooks, applied, logs } = receiver({
			...store,
			claim: async () => {
				throw new Error('redis down');
			},
		});
		expect(
			await webhooks.receive(
				await post('user.enabled', '2026-12-01T10:00:00Z'),
			),
		).toBe(500);
		expect(applied).toEqual([]);
		expect(logs.some((line) => line.includes('redis down'))).toBe(true);
	});

	test('a throwing complete releases the claim, so the retry runs again', async () => {
		const store = memoryDedupeStore();
		let fail = true;
		const { webhooks, applied } = receiver({
			...store,
			complete: async (id, token, ttl) => {
				if (fail) throw new Error('redis down');
				await store.complete(id, token, ttl);
			},
		});
		const request = await post('user.enabled', '2026-12-01T10:00:00Z', 'msg_c');
		expect(await webhooks.receive(request.clone())).toBe(500);
		fail = false;
		expect(await webhooks.receive(request)).toBe(200);
		expect(applied).toEqual(['enabled', 'enabled']);
	});

	test('an expired lease: the late owner cannot free the one that took over', async () => {
		let now = 0;
		const store = memoryDedupeStore(() => now);
		const { webhooks } = receiver({
			...store,
			claim: (id, lease) => store.claim(id, lease),
		});
		const first = await store.claim('msg_l', 100);
		now = 101;
		const second = await store.claim('msg_l', 100);
		if (first.status !== 'new' || second.status !== 'new')
			throw new Error('claim');
		await store.release('msg_l', first.token);
		expect(
			await webhooks.receive(
				await post('user.enabled', '2026-12-01T10:00:00Z', 'msg_l'),
			),
		).toBe(503);
	});

	test('an unexpected throw of the verifier is a deliberate 500, logged', async () => {
		const { webhooks, logs } = receiver();
		const request = await post('user.enabled', '2026-12-01T10:00:00Z');
		Object.defineProperty(request, 'headers', {
			get() {
				throw new Error('headers broke');
			},
		});
		expect(await webhooks.receive(request)).toBe(500);
		expect(logs.some((line) => line.includes('headers broke'))).toBe(true);
	});

	test('two deliveries for one user never interleave: the newer waits, and wins once retried', async () => {
		const applied: string[] = [];
		let release: () => void = () => undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const webhooks = clavixWebhooks({
			secret,
			dedupe: memoryDedupeStore(),
			order: memoryStatusOrderStore(),
			resolve: () => ({ id: 'u1' }),
			on: {
				'user.disabled': async () => {
					await gate;
					applied.push('disabled');
				},
				'user.enabled': () => void applied.push('enabled'),
			},
		});
		const older = webhooks.receive(
			await post('user.disabled', '2026-12-01T10:00:00Z', 'msg_old'),
		);
		await Bun.sleep(10);
		const newer = await post('user.enabled', '2026-12-01T10:05:00Z', 'msg_new');
		expect(await webhooks.receive(newer.clone())).toBe(503);
		release();
		expect(await older).toBe(200);
		expect(await webhooks.receive(newer)).toBe(200);
		expect(applied).toEqual(['disabled', 'enabled']);
	});

	test('the user lease is freed when the handler throws, so a retry runs', async () => {
		let fail = true;
		const applied: string[] = [];
		const webhooks = clavixWebhooks({
			secret,
			dedupe: memoryDedupeStore(),
			order: memoryStatusOrderStore(),
			resolve: () => ({ id: 'u1' }),
			on: {
				'user.enabled': () => {
					if (fail) throw new Error('boom');
					applied.push('enabled');
				},
			},
		});
		const request = await post('user.enabled', '2026-12-01T10:00:00Z', 'msg_t');
		expect(await webhooks.receive(request.clone())).toBe(500);
		fail = false;
		expect(await webhooks.receive(request)).toBe(200);
		expect(applied).toEqual(['enabled']);
	});

	test('a deletion waits for a running disable of the same user', async () => {
		let release: () => void = () => undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const applied: string[] = [];
		const webhooks = clavixWebhooks({
			secret,
			dedupe: memoryDedupeStore(),
			order: memoryStatusOrderStore(),
			resolve: () => ({ id: 'u1' }),
			on: {
				'user.disabled': async () => {
					await gate;
					applied.push('disabled');
				},
				'user.deleted': () => void applied.push('deleted'),
			},
		});
		const disable = webhooks.receive(
			await post('user.disabled', '2026-12-01T10:00:00Z', 'msg_d1'),
		);
		await Bun.sleep(10);
		const erase = await post('user.deleted', '2026-12-01T10:01:00Z', 'msg_d2');
		expect(await webhooks.receive(erase.clone())).toBe(503);
		release();
		expect(await disable).toBe(200);
		expect(await webhooks.receive(erase)).toBe(200);
		expect(applied).toEqual(['disabled', 'deleted']);
	});
});
