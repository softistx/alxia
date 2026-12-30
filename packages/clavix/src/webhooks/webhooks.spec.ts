import { describe, expect, test } from 'bun:test';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alxia } from '@softistx/alxia';
import { mintWebhookSecret } from '@softistx/janus-webhooks';
import { memoryDedupeStore } from './dedupe';
import { clavixWebhookRoute } from './route';
import type { ClavixWebhookCall, ClavixWebhooksOptions } from './types';
import { clavixWebhooks } from './webhooks';

const secret = mintWebhookSecret();

async function sign(
	key: string,
	id: string,
	stamp: number,
	body: string,
): Promise<string> {
	const hmac = await crypto.subtle.importKey(
		'raw',
		Buffer.from(key.slice('whsec_'.length), 'base64'),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	);
	const mac = await crypto.subtle.sign(
		'HMAC',
		hmac,
		new TextEncoder().encode(`${id}.${stamp}.${body}`),
	);
	return `v1,${Buffer.from(mac).toString('base64')}`;
}

interface Sent {
	id?: string;
	secret?: string;
	stamp?: number;
	body?: string;
	method?: string;
	headers?: Record<string, string>;
}

async function delivery(payload: unknown, sent: Sent = {}): Promise<Request> {
	const body = sent.body ?? JSON.stringify(payload);
	const id = sent.id ?? `msg_${crypto.randomUUID()}`;
	const stamp = sent.stamp ?? Math.floor(Date.now() / 1000);
	return new Request('https://app.example/webhooks/clavix', {
		method: sent.method ?? 'POST',
		headers: {
			'content-type': 'application/json',
			'webhook-id': id,
			'webhook-timestamp': String(stamp),
			'webhook-signature': await sign(sent.secret ?? secret, id, stamp, body),
			...sent.headers,
		},
		...(sent.method === 'GET' ? {} : { body }),
	});
}

const event = (type: string, userId = 'sub-1', extra = {}) => ({
	type,
	timestamp: '2026-12-01T10:00:00.000Z',
	data: { tenantId: 't1', userId },
	...extra,
});

interface AppUser {
	readonly id: string;
}

function receiver(extra: Partial<ClavixWebhooksOptions<AppUser>> = {}) {
	const calls: ClavixWebhookCall<AppUser>[] = [];
	const logs: string[] = [];
	const webhooks = clavixWebhooks<AppUser>({
		secret,
		dedupe: memoryDedupeStore(),
		resolve: (sub) => (sub === 'sub-1' ? { id: 'u1' } : null),
		on: {
			'user.deleted': (call) => void calls.push(call),
			'user.disabled': (call) => void calls.push(call),
			'user.enabled': (call) => void calls.push(call),
		},
		onLog: (message) => void logs.push(message),
		...extra,
	});
	return { webhooks, calls, logs };
}

describe('clavixWebhooks', () => {
	test('a signed user.deleted reaches its handler with the resolved user', async () => {
		const { webhooks, calls } = receiver();
		const response = await webhooks.handler(
			await delivery(event('user.deleted'), { id: 'msg_1' }),
		);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(calls).toHaveLength(1);
		expect(calls[0]?.user).toEqual({ id: 'u1' });
		expect(calls[0]?.id).toBe('msg_1');
		expect(calls[0]?.event).toEqual({
			type: 'user.deleted',
			sub: 'sub-1',
			tenantId: 't1',
			userType: undefined,
		});
		expect(calls[0]?.at?.toISOString()).toBe('2026-12-01T10:00:00.000Z');
	});

	test('profile events reach their handler, user.profileUpdated with its fields', async () => {
		const { webhooks, calls } = receiver({
			on: {
				'user.profileUpdated': (call) => void calls.push(call),
				'user.avatarChanged': (call) => void calls.push(call),
				'user.avatarRemoved': (call) => void calls.push(call),
			},
		});
		const send = (type: string, extra = {}) =>
			delivery(
				{
					type,
					timestamp: '2026-12-01T10:00:00.000Z',
					data: { tenantId: 't1', userId: 'sub-1', ...extra },
				},
				{ id: `msg_${type}` },
			).then((request) => webhooks.handler(request));
		for (const [type, extra] of [
			['user.profileUpdated', { fields: ['givenName', 'locale', 7] }],
			['user.avatarChanged', {}],
			['user.avatarRemoved', {}],
		] as const) {
			expect((await send(type, extra)).status).toBe(200);
		}
		expect(calls.map((c) => c.event.type)).toEqual([
			'user.profileUpdated',
			'user.avatarChanged',
			'user.avatarRemoved',
		]);
		expect(calls[0]?.event.fields).toEqual(['givenName', 'locale']);
		expect(calls[1]?.event.fields).toBeUndefined();
	});

	test('profile events are not ordered: no timestamp needed, no mark left', async () => {
		const marks: Date[] = [];
		const { webhooks, calls } = receiver({
			on: { 'user.profileUpdated': (call) => void calls.push(call) },
			order: {
				lastAt: async () => undefined,
				setAt: async (_sub: string, at: Date) => void marks.push(at),
			},
		});
		const request = await delivery(
			{ type: 'user.profileUpdated', data: { userId: 'sub-1' } },
			{ id: 'msg_p' },
		);
		expect((await webhooks.handler(request)).status).toBe(200);
		expect(calls).toHaveLength(1);
		expect(marks).toEqual([]);
	});

	test('the three types go to their own handler', async () => {
		const { webhooks, calls } = receiver();
		for (const type of ['user.disabled', 'user.enabled']) {
			expect(
				(await webhooks.receive(await delivery(event(type)))).valueOf(),
			).toBe(200);
		}
		expect(calls.map((call) => call.event.type)).toEqual([
			'user.disabled',
			'user.enabled',
		]);
	});

	test('a sub that is not the primary identity of a user is skipped with a 200', async () => {
		const { webhooks, calls, logs } = receiver();
		const status = await webhooks.receive(
			await delivery(event('user.deleted', 'linked-only-sub')),
		);
		expect(status).toBe(200);
		expect(calls).toHaveLength(0);
		expect(logs.join()).toContain('no primary account');
	});

	test('a repeat of a handled id is a 200 that runs nothing again', async () => {
		const { webhooks, calls } = receiver();
		const first = await delivery(event('user.disabled'), { id: 'msg_dup' });
		const again = await delivery(event('user.disabled'), { id: 'msg_dup' });
		expect(await webhooks.receive(first)).toBe(200);
		expect(await webhooks.receive(again)).toBe(200);
		expect(calls).toHaveLength(1);
	});

	test('a handler that throws is a 500, and the retry runs it again', async () => {
		let attempts = 0;
		const { webhooks, logs } = receiver({
			on: {
				'user.deleted': () => {
					attempts += 1;
					if (attempts === 1) throw new Error('database down');
				},
			},
		});
		expect(
			await webhooks.receive(
				await delivery(event('user.deleted'), { id: 'msg_r' }),
			),
		).toBe(500);
		expect(logs.join()).toContain('database down');
		expect(
			await webhooks.receive(
				await delivery(event('user.deleted'), { id: 'msg_r' }),
			),
		).toBe(200);
		expect(attempts).toBe(2);
	});

	test('a resolve that throws is a 500', async () => {
		const { webhooks } = receiver({
			resolve: () => {
				throw new Error('store down');
			},
		});
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			500,
		);
	});

	test('a delivery still being handled is a 503 with a retry-after', async () => {
		let release: () => void = () => undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const { webhooks } = receiver({ on: { 'user.deleted': () => gate } });
		const first = webhooks.receive(
			await delivery(event('user.deleted'), { id: 'msg_slow' }),
		);
		await Bun.sleep(5);
		const second = await webhooks.handler(
			await delivery(event('user.deleted'), { id: 'msg_slow' }),
		);
		expect(second.status).toBe(503);
		expect(second.headers.get('retry-after')).toBe('30');
		release();
		expect(await first).toBe(200);
	});

	test('a bad signature, a stale timestamp and a wrong secret are 401', async () => {
		const { webhooks, calls } = receiver();
		const bad = await delivery(event('user.deleted'), {
			headers: { 'webhook-signature': 'v1,AAAA' },
		});
		const stale = await delivery(event('user.deleted'), {
			stamp: Math.floor(Date.now() / 1000) - 3600,
		});
		const other = await delivery(event('user.deleted'), {
			secret: mintWebhookSecret(),
		});
		for (const request of [bad, stale, other]) {
			expect(await webhooks.receive(request)).toBe(401);
		}
		expect(calls).toHaveLength(0);
	});

	test('a tampered body is a 401', async () => {
		const { webhooks } = receiver();
		const signed = await delivery(event('user.deleted'));
		const forged = new Request(signed.url, {
			method: 'POST',
			headers: signed.headers,
			body: JSON.stringify(event('user.deleted', 'sub-2')),
		});
		expect(await webhooks.receive(forged)).toBe(401);
	});

	test('a signed body that is not JSON is a 400', async () => {
		const { webhooks } = receiver();
		expect(
			await webhooks.receive(await delivery(null, { body: 'not json' })),
		).toBe(400);
	});

	test('a user event with no userId, and a body that is not an object, are 400', async () => {
		const { webhooks } = receiver();
		for (const payload of [
			{ type: 'user.deleted', data: {} },
			{ type: 'user.deleted', data: { userId: 7 } },
			{ type: 'user.deleted' },
			{ data: { userId: 'sub-1' } },
			[1, 2],
		]) {
			expect(await webhooks.receive(await delivery(payload))).toBe(400);
		}
	});

	test('a type that is not a user event is a 200 and ignored', async () => {
		const { webhooks, calls, logs } = receiver();
		expect(await webhooks.receive(await delivery(event('user.created')))).toBe(
			200,
		);
		expect(calls).toHaveLength(0);
		expect(logs.join()).toContain('user.created ignored');
	});

	test('an event with no handler is a 200 and resolves nothing', async () => {
		let resolved = 0;
		const { webhooks } = receiver({
			on: {},
			resolve: () => {
				resolved += 1;
				return { id: 'u1' };
			},
		});
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			200,
		);
		expect(resolved).toBe(0);
	});

	test('a body over maxBytes is a 413, declared or not', async () => {
		const { webhooks } = receiver({ maxBytes: 100 });
		const big = JSON.stringify(event('user.deleted', 'x'.repeat(200)));
		expect(await webhooks.receive(await delivery(null, { body: big }))).toBe(
			413,
		);
		const request = await delivery(null, { body: big });
		request.headers.set('content-length', '10');
		expect(await webhooks.receive(request)).toBe(413);
	});

	test('a method other than POST is a 405 with allow', async () => {
		const { webhooks } = receiver();
		const response = await webhooks.handler(
			await delivery(event('user.deleted'), { method: 'GET' }),
		);
		expect(response.status).toBe(405);
		expect(response.headers.get('allow')).toBe('POST');
	});

	test('both secrets are accepted while Clavix rolls it', async () => {
		const next = mintWebhookSecret();
		const { webhooks } = receiver({ secret: [secret, next] });
		expect(
			await webhooks.receive(
				await delivery(event('user.deleted'), { secret: next }),
			),
		).toBe(200);
	});

	test('the tolerance is configurable', async () => {
		const { webhooks } = receiver({ tolerance: 5_000_000 });
		const old = await delivery(event('user.deleted'), {
			stamp: Math.floor(Date.now() / 1000) - 3600,
		});
		expect(await webhooks.receive(old)).toBe(200);
	});
});

describe('unlinked', () => {
	const linked = { resolve: () => null };

	test('is called on a user.deleted that resolve answered null for', async () => {
		const seen: string[] = [];
		const { webhooks, calls } = receiver({
			...linked,
			unlinked: (e) => void seen.push(`${e.type}:${e.sub}`),
		});
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			200,
		);
		expect(seen).toEqual(['user.deleted:sub-1']);
		expect(calls).toEqual([]);
	});

	test('is not called for a resolved user, nor for a status event, and runs once per id', async () => {
		const seen: string[] = [];
		const unlinked = (e: { sub: string }) => void seen.push(e.sub);
		const resolved = receiver({ unlinked });
		await resolved.webhooks.receive(await delivery(event('user.deleted')));
		const other = receiver({ ...linked, unlinked });
		await other.webhooks.receive(await delivery(event('user.disabled')));
		const repeat = await delivery(event('user.deleted'), { id: 'msg_same' });
		await other.webhooks.receive(repeat.clone());
		await other.webhooks.receive(repeat.clone());
		expect(seen).toEqual(['sub-1']);
	});

	test('runs without an on handler, and a throw is a 500 that Clavix retries', async () => {
		let fail = true;
		const { webhooks } = receiver({
			...linked,
			on: {},
			unlinked: () => {
				if (fail) throw new Error('store down');
			},
		});
		const request = await delivery(event('user.deleted'), { id: 'msg_u' });
		expect(await webhooks.receive(request.clone())).toBe(500);
		fail = false;
		expect(await webhooks.receive(request.clone())).toBe(200);
	});
});

describe('the secret', () => {
	const dir = mkdtempSync(join(tmpdir(), 'clavix-webhooks-'));
	const fileOf = (name: string, text: string, mode = 0o600) => {
		const path = join(dir, name);
		writeFileSync(path, text);
		chmodSync(path, mode);
		return path;
	};
	const make = (extra: Partial<ClavixWebhooksOptions<AppUser>>) => () =>
		clavixWebhooks<AppUser>({
			dedupe: memoryDedupeStore(),
			resolve: () => null,
			on: {},
			...extra,
		});

	test('a secretFile is read once, white space around it ignored', async () => {
		const path = fileOf('ok', `${secret}\n`);
		const { webhooks } = receiver({ secret: undefined, secretFile: path });
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			200,
		);
	});

	test('a file readable by others is a 500 with a log, without its content', async () => {
		const path = fileOf('open', secret, 0o644);
		const { webhooks, logs } = receiver({
			secret: undefined,
			secretFile: path,
		});
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			500,
		);
		expect(logs.join()).toMatch(/secretFile is readable by group or others/);
		expect(logs.join()).not.toContain(secret);
	});

	test('a malformed secret in the file is a 500, not a start-up error', async () => {
		const path = fileOf('bad', 'whsec_AAAA');
		const { webhooks, logs } = receiver({
			secret: undefined,
			secretFile: path,
		});
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			500,
		);
		expect(logs.join()).toMatch(/secret 1 is not a valid whsec_ secret/);
	});

	test('a path under a file is a 503, and a parent folder that cannot be entered is a 500', async () => {
		const file = fileOf('plain', secret);
		const under = receiver({ secret: undefined, secretFile: `${file}/x` });
		expect(
			await under.webhooks.receive(await delivery(event('user.deleted'))),
		).toBe(503);
		if (process.getuid?.() === 0) return;
		const parent = mkdtempSync(join(dir, 'locked-'));
		const inner = join(parent, 'secret');
		writeFileSync(inner, secret, { mode: 0o600 });
		chmodSync(parent, 0o000);
		try {
			const { webhooks, logs } = receiver({
				secret: undefined,
				secretFile: inner,
			});
			expect(
				await webhooks.receive(await delivery(event('user.deleted'))),
			).toBe(500);
			expect(logs.join()).toMatch(/does not exist or cannot be reached/);
		} finally {
			chmodSync(parent, 0o700);
		}
	});

	test('a missing, empty or directory secretFile builds, answers 503 with retry-after, and is read again', async () => {
		for (const path of [join(dir, 'nope'), fileOf('empty', ' \n'), dir]) {
			const { webhooks, logs } = receiver({
				secret: undefined,
				secretFile: path,
			});
			const request = await delivery(event('user.deleted'));
			expect(await webhooks.receive(request)).toBe(503);
			expect(logs.join()).toMatch(/secretFile is not there yet/);
			const answered = await webhooks.handler(
				await delivery(event('user.deleted')),
			);
			expect(answered.headers.get('retry-after')).toBe('30');
		}
		const path = join(dir, 'late');
		const { webhooks } = receiver({ secret: undefined, secretFile: path });
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			503,
		);
		fileOf('late', secret);
		expect(await webhooks.receive(await delivery(event('user.deleted')))).toBe(
			200,
		);
		rmSync(path);
		expect(await webhooks.receive(await delivery(event('user.enabled')))).toBe(
			200,
		);
	});

	test('no secret, both, and a malformed one are refused, naming no value', () => {
		expect(make({})).toThrow(
			'clavixWebhooks: give secret or secretFile, one of them',
		);
		expect(make({ secret, secretFile: join(dir, 'ok') })).toThrow(
			'clavixWebhooks: give secret or secretFile, one of them',
		);
		const bad = 'whsec_AAAA';
		expect(make({ secret: bad })).toThrow(
			/^clavixWebhooks: secret 1 is not a valid whsec_ secret \(.*24 bytes/,
		);
		expect(make({ secret: [secret, secret, secret] })).toThrow(
			'clavixWebhooks: give one whsec_ secret, or two while Clavix rolls it',
		);
	});
});

describe('clavixWebhookRoute', () => {
	test('serves POST /webhooks/clavix in an alxia app, with the receiver answers', async () => {
		const { webhooks, calls } = receiver();
		const app = alxia().plugin(clavixWebhookRoute(webhooks));
		const ok = await delivery(event('user.deleted'));
		const response = await app.request('/webhooks/clavix', {
			method: 'POST',
			headers: ok.headers,
			body: await ok.text(),
		});
		expect(response.status).toBe(200);
		expect(calls).toHaveLength(1);
		const refused = await app.request('/webhooks/clavix', {
			method: 'POST',
			headers: { 'webhook-id': 'x' },
			body: '{}',
		});
		expect(refused.status).toBe(401);
	});

	test('takes another path', async () => {
		const { webhooks } = receiver();
		const app = alxia().plugin(clavixWebhookRoute(webhooks, '/hooks/idp'));
		const ok = await delivery(event('user.deleted'));
		const response = await app.request('/hooks/idp', {
			method: 'POST',
			headers: ok.headers,
			body: await ok.text(),
		});
		expect(response.status).toBe(200);
	});
});

describe('memoryDedupeStore', () => {
	test('claims once, completes, forgets after the ttl and releases', async () => {
		let now = 0;
		const store = memoryDedupeStore(() => now);
		const first = await store.claim('a', 100);
		expect(first.status).toBe('new');
		expect((await store.claim('a', 100)).status).toBe('processing');
		if (first.status !== 'new') throw new Error('claim');
		await store.complete('a', first.token, 1000);
		expect((await store.claim('a', 100)).status).toBe('done');
		now = 1001;
		const second = await store.claim('a', 100);
		expect(second.status).toBe('new');
		if (second.status !== 'new') throw new Error('claim');
		await store.release('a', second.token);
		expect((await store.claim('a', 100)).status).toBe('new');
	});

	test('a stale token neither releases nor completes the call that took over', async () => {
		let now = 0;
		const store = memoryDedupeStore(() => now);
		const old = await store.claim('a', 100);
		now = 101;
		const fresh = await store.claim('a', 100);
		if (old.status !== 'new' || fresh.status !== 'new')
			throw new Error('claim');
		await store.release('a', old.token);
		await store.complete('a', old.token, 1000);
		expect((await store.claim('a', 100)).status).toBe('processing');
		await store.complete('a', fresh.token, 1000);
		expect((await store.claim('a', 100)).status).toBe('done');
	});
});

describe('user.emailChanged', () => {
	test('reaches its handler once, with the sub and the event time', async () => {
		const calls: ClavixWebhookCall<AppUser>[] = [];
		const { webhooks } = receiver({
			on: { 'user.emailChanged': (call) => void calls.push(call) },
		});
		const sent = { id: 'msg_email' };
		const body = event('user.emailChanged');
		expect(await webhooks.receive(await delivery(body, sent))).toBe(200);
		expect(await webhooks.receive(await delivery(body, sent))).toBe(200);
		expect(calls).toHaveLength(1);
		expect(calls[0]?.event.sub).toBe('sub-1');
		expect(calls[0]?.event.type).toBe('user.emailChanged');
		expect(calls[0]?.at).toEqual(new Date('2026-12-01T10:00:00.000Z'));
	});

	test('is refused under another secret, and the handler does not run', async () => {
		const calls: unknown[] = [];
		const { webhooks } = receiver({
			on: { 'user.emailChanged': (call) => void calls.push(call) },
		});
		const request = await delivery(event('user.emailChanged'), {
			secret: mintWebhookSecret(),
		});
		expect(await webhooks.receive(request)).toBe(401);
		expect(calls).toHaveLength(0);
	});
});
