import { describe, expect, test } from 'bun:test';
import { createChallenge, memoryReplayStore } from '@softistx/captcha';
import { createMemoryMailer, MailFailure } from '@softistx/mail';
import { useRedis } from '../test/server';
import type { InquiryContext } from './context';
import { handleInquiry, inquiryChallenge, inquiryDataOf } from './handle';

const db = useRedis();
const SECRET = 'a-test-secret-of-at-least-16-bytes';
const NOW = 1_700_000_000_000;

/** A difficulty of 0 keeps the proof of work out of these specs. */
async function solved(
	kind: 'demo' | 'contact',
	ctx: Pick<InquiryContext, 'captchaSecret' | 'now'>,
) {
	const { token } = await inquiryChallenge(kind, { ...ctx, difficulty: 0 });
	return { token, nonce: '0' };
}

const demo = {
	name: 'Ada Lovelace',
	email: 'Ada@Acme.example',
	organisation: 'Acme',
	size: '11-50',
	message: 'Hello <b>there</b>',
	language: 'fr',
};
const contact = {
	name: 'Grace',
	email: 'grace@acme.example',
	reason: 'press',
	message: 'A question',
	language: 'en',
};

function setup(overrides: Partial<InquiryContext> = {}) {
	const mailer = createMemoryMailer();
	const state = { now: NOW };
	const ctx: InquiryContext = {
		appName: 'Acme',
		to: 'inbox@acme.example',
		mailer,
		redis: db.client,
		replayStore: memoryReplayStore({ now: () => state.now }),
		captchaSecret: SECRET,
		now: () => state.now,
		address: '203.0.113.7',
		...overrides,
	};
	return { ctx, mailer, state };
}

async function submit(
	kind: 'demo' | 'contact',
	fields: Record<string, unknown>,
	ctx: InquiryContext,
) {
	const proof = await solved(kind, ctx);
	return handleInquiry({ kind, data: { ...fields, ...proof } }, ctx);
}

describe('validation', () => {
	test('a valid demo request is sent to the operator with Reply-To', async () => {
		const { ctx, mailer } = setup();
		expect(await submit('demo', demo, ctx)).toEqual({ ok: true });
		const [operator] = mailer.sent;
		expect(operator?.subject).toBe('[Acme] Demande de démo');
		expect(operator?.to).toBe('inbox@acme.example');
		expect(operator?.replyTo).toEqual({
			name: 'Ada Lovelace',
			address: 'ada@acme.example',
		});
		expect(operator?.html).toContain('Hello &lt;b&gt;there&lt;/b&gt;');
		expect(operator?.html).not.toContain('<b>there');
		expect(operator?.text).toContain('Organisation: Acme');
		expect(operator?.idempotencyKey).toMatch(/^inquiry-[0-9a-f]{64}$/);
	});

	test('a valid contact message names its reason', async () => {
		const { ctx, mailer } = setup();
		expect(await submit('contact', contact, ctx)).toEqual({ ok: true });
		expect(mailer.sent[0]?.subject).toBe('[Acme] Contact — Presse');
	});

	test('the message of a demo is optional, the one of a contact is not', async () => {
		const { ctx } = setup();
		const { message: _, ...withoutMessage } = demo;
		expect(await submit('demo', withoutMessage, ctx)).toEqual({ ok: true });
		const { message: __, ...contactWithout } = contact;
		const result = await submit('contact', contactWithout, ctx);
		expect(result).toEqual({
			ok: false,
			code: 'invalid',
			issues: [{ field: 'message', code: 'invalid_type' }],
		});
	});

	test('reports each bad field and sends nothing', async () => {
		const { ctx, mailer } = setup();
		const result = await submit(
			'demo',
			{ ...demo, email: 'nope', size: '5', language: 'de' },
			ctx,
		);
		expect(result.ok).toBe(false);
		if (!result.ok && result.code === 'invalid') {
			expect(result.issues.map((i) => i.field).sort()).toEqual([
				'email',
				'language',
				'size',
			]);
		}
		expect(mailer.sent).toHaveLength(0);
	});

	test('refuses a line break in a name, which would split a header', async () => {
		const { ctx } = setup();
		const result = await submit(
			'demo',
			{ ...demo, name: 'Ada\r\nBcc: x@y.example' },
			ctx,
		);
		expect(result).toMatchObject({ ok: false, code: 'invalid' });
	});

	test('an unknown kind or a non-object is invalid', async () => {
		const { ctx } = setup();
		expect(await handleInquiry({ kind: 'spam', data: {} }, ctx)).toMatchObject({
			code: 'invalid',
		});
		expect(await handleInquiry({ kind: 'demo', data: 'x' }, ctx)).toMatchObject(
			{ code: 'invalid' },
		);
	});

	test('a message past the bound is invalid', async () => {
		const { ctx } = setup();
		const result = await submit(
			'contact',
			{ ...contact, message: 'x'.repeat(5001) },
			ctx,
		);
		expect(result).toMatchObject({ ok: false, code: 'invalid' });
	});
});

describe('sizes', () => {
	const sizes = {
		label: 'Élèves <inscrits>',
		options: { s: 'Moins de 200', m: '200 à 800 & "plus"' },
	};

	test('by default the operator reads the code under Taille', async () => {
		const { ctx, mailer } = setup();
		await submit('demo', demo, ctx);
		expect(mailer.sent[0]?.text).toContain('Taille: 11-50');
		expect(mailer.sent[0]?.html).toContain('>Taille</th><td>11-50</td>');
	});

	test("the app's label and wording reach the operator, escaped", async () => {
		const { ctx, mailer } = setup({ sizes });
		expect(await submit('demo', { ...demo, size: 'm' }, ctx)).toEqual({
			ok: true,
		});
		const [operator, ack] = mailer.sent;
		expect(operator?.text).toContain('Élèves <inscrits>: 200 à 800 & "plus"');
		expect(operator?.text).not.toContain('Taille');
		expect(operator?.html).toContain(
			'>Élèves &lt;inscrits&gt;</th><td>200 à 800 &amp; &quot;plus&quot;</td>',
		);
		expect(ack?.text).not.toContain('800');
	});

	test('only the given codes are accepted', async () => {
		const { ctx, mailer } = setup({ sizes });
		for (const size of [
			'11-50',
			'xl',
			'Moins de 200',
			'toString',
			'__proto__',
			undefined,
		]) {
			expect(await submit('demo', { ...demo, size }, ctx)).toEqual({
				ok: false,
				code: 'invalid',
				issues: [{ field: 'size', code: 'invalid_value' }],
			});
		}
		expect(mailer.sent).toHaveLength(0);
	});

	test('empty options throw, and leave the contact form alone', async () => {
		const { ctx, mailer } = setup({ sizes: { label: 'Lits', options: {} } });
		await expect(submit('demo', demo, ctx)).rejects.toThrow(
			new TypeError('sizes.options needs at least one code'),
		);
		expect(mailer.sent).toHaveLength(0);
		expect(await submit('contact', contact, ctx)).toEqual({ ok: true });
	});
});

describe('honeypot', () => {
	test('a filled trap answers success and sends nothing', async () => {
		const { ctx, mailer } = setup();
		const result = await handleInquiry(
			{ kind: 'demo', data: { ...demo, website: 'http://spam.example' } },
			ctx,
		);
		expect(result).toEqual({ ok: true });
		expect(mailer.sent).toHaveLength(0);
	});

	test('the trap field name is configurable', async () => {
		const { ctx, mailer } = setup({ honeypot: 'url' });
		expect(
			await handleInquiry({ kind: 'demo', data: { url: 'x' } }, ctx),
		).toEqual({ ok: true });
		expect(mailer.sent).toHaveLength(0);
	});
});

describe('captcha', () => {
	test('a missing proof is refused as invalid', async () => {
		const { ctx, mailer } = setup();
		expect(await handleInquiry({ kind: 'demo', data: demo }, ctx)).toEqual({
			ok: false,
			code: 'captcha',
			reason: 'invalid',
		});
		expect(mailer.sent).toHaveLength(0);
	});

	test('a replayed token is refused', async () => {
		const { ctx } = setup();
		const proof = await solved('demo', ctx);
		const data = { ...demo, ...proof };
		expect(await handleInquiry({ kind: 'demo', data }, ctx)).toEqual({
			ok: true,
		});
		expect(await handleInquiry({ kind: 'demo', data }, ctx)).toEqual({
			ok: false,
			code: 'captcha',
			reason: 'replayed',
		});
	});

	test('a token for another kind is refused with scope', async () => {
		const { ctx } = setup();
		const proof = await solved('contact', ctx);
		const result = await handleInquiry(
			{ kind: 'demo', data: { ...demo, ...proof } },
			ctx,
		);
		expect(result).toEqual({ ok: false, code: 'captcha', reason: 'scope' });
	});

	test('an expired token is refused', async () => {
		const { ctx, state } = setup();
		const proof = await solved('demo', ctx);
		state.now += 11 * 60_000;
		const result = await handleInquiry(
			{ kind: 'demo', data: { ...demo, ...proof } },
			ctx,
		);
		expect(result).toEqual({ ok: false, code: 'captcha', reason: 'expired' });
	});

	test('a token signed with another secret is invalid', async () => {
		const { ctx } = setup();
		const { token } = await createChallenge({
			secret: 'another-secret-of-16-bytes!',
			scope: 'demo',
			difficulty: 0,
			now: NOW,
		});
		const result = await handleInquiry(
			{ kind: 'demo', data: { ...demo, token, nonce: '0' } },
			ctx,
		);
		expect(result).toEqual({ ok: false, code: 'captcha', reason: 'invalid' });
	});

	test('a validation error does not spend the token', async () => {
		const { ctx } = setup();
		const proof = await solved('demo', ctx);
		await handleInquiry(
			{ kind: 'demo', data: { ...demo, email: 'x', ...proof } },
			ctx,
		);
		expect(
			await handleInquiry({ kind: 'demo', data: { ...demo, ...proof } }, ctx),
		).toEqual({ ok: true });
	});
});

describe('rate limit', () => {
	test('refuses past the limit with a retry delay, per address', async () => {
		const { ctx, mailer } = setup({ rateLimit: { limit: 2, perMs: 60_000 } });
		expect(await submit('contact', contact, ctx)).toEqual({ ok: true });
		expect(await submit('contact', contact, ctx)).toEqual({ ok: true });
		const third = await submit('contact', contact, ctx);
		expect(third).toMatchObject({ ok: false, code: 'rate-limited' });
		if (!third.ok && third.code === 'rate-limited')
			expect(third.retryAfterMs).toBeGreaterThan(0);
		expect(
			mailer.sent.filter((m) => m.tags?.['kind'] === 'contact'),
		).toHaveLength(2);
		expect(
			await submit('contact', contact, { ...ctx, address: '203.0.113.8' }),
		).toEqual({ ok: true });
	});

	test('a Redis that fails closes the limit by default and opens it on request', async () => {
		const broken = {
			send: () => Promise.reject(new Error('down')),
			set: () => Promise.reject(new Error('down')),
		} as never;
		const closed = setup({ redis: broken });
		expect(await submit('demo', demo, closed.ctx)).toEqual({
			ok: false,
			code: 'send-failed',
		});
		const errors: string[] = [];
		const open = setup({
			redis: broken,
			rateLimitFailure: 'open',
			onError: (stage) => errors.push(stage),
		});
		expect(await submit('demo', demo, open.ctx)).toEqual({ ok: true });
		expect(errors).toContain('rate-limit');
		expect(open.mailer.sent).toHaveLength(1);
	});
});

describe('redis keys', () => {
	async function keysOf(pattern: string) {
		return ((await db.client.send('KEYS', [pattern])) as string[]).sort();
	}

	test('default keys are unprefixed', async () => {
		const { ctx } = setup({ rateLimit: { limit: 10 } });
		await submit('contact', contact, ctx);
		expect(await keysOf('*inquiry:*')).toEqual(
			expect.arrayContaining([expect.stringMatching(/^inquiry:/)]),
		);
		const all = await keysOf('*inquiry:*');
		expect(all.every((k) => k.startsWith('inquiry:'))).toBe(true);
		expect(all.some((k) => k.startsWith('inquiry:ack:'))).toBe(true);
		expect(all.some((k) => !k.startsWith('inquiry:ack:'))).toBe(true);
	});

	test('redisPrefix prefixes the rate limit and the ack key', async () => {
		const { ctx } = setup({ rateLimit: { limit: 10 }, redisPrefix: 'app-ui' });
		await submit('contact', contact, ctx);
		const all = await keysOf('*inquiry:*');
		expect(all.length).toBeGreaterThanOrEqual(2);
		expect(all.every((k) => k.startsWith('app-ui:inquiry:'))).toBe(true);
		expect(all.some((k) => k.startsWith('app-ui:inquiry:ack:'))).toBe(true);
		expect(all.some((k) => !k.startsWith('app-ui:inquiry:ack:'))).toBe(true);
	});
});

describe('acknowledgment', () => {
	test('is sent in the page language, once per address per hour', async () => {
		const { ctx, mailer } = setup({ rateLimit: { limit: 10 } });
		await submit('demo', demo, ctx);
		await submit('demo', { ...demo, email: 'ADA@acme.example ' }, ctx);
		const acks = mailer.sent.filter((m) => m.tags?.['kind'] === 'ack');
		expect(acks).toHaveLength(1);
		expect(acks[0]?.to).toBe('ada@acme.example');
		expect(acks[0]?.subject).toBe('Acme : nous avons bien reçu votre message');
		expect(acks[0]?.text).toContain('Bonjour,');
		expect(acks[0]?.text).not.toContain('Ada');
		expect(acks[0]?.idempotencyKey).toMatch(/^inquiry-ack-/);
	});

	test('is in English for an English page, and never echoes the message', async () => {
		const { ctx, mailer } = setup();
		await submit(
			'contact',
			{ ...contact, message: '<script>alert(1)</script>', name: 'G<i>' },
			ctx,
		);
		const ack = mailer.sent.find((m) => m.tags?.['kind'] === 'ack');
		expect(ack?.subject).toBe('Acme: we received your message');
		expect(ack?.html).not.toContain('script');
		expect(ack?.text).not.toContain('script');
		expect(ack?.html).not.toContain('G&lt;i');
	});

	test('can be sent again an hour later', async () => {
		const { ctx, mailer, state } = setup({ rateLimit: { limit: 10 } });
		await submit('contact', contact, ctx);
		const keys = (await db.client.send('KEYS', ['inquiry:ack:*'])) as string[];
		expect(keys).toHaveLength(1);
		await db.client.send('DEL', keys); // what Redis does when the hour is over
		state.now += 60 * 60_000;
		await submit('contact', contact, ctx);
		expect(mailer.sent.filter((m) => m.tags?.['kind'] === 'ack')).toHaveLength(
			2,
		);
	});

	test('a failed acknowledgment does not fail the submission and can be retried', async () => {
		const { ctx, mailer } = setup({ rateLimit: { limit: 10 } });
		const send = mailer.send.bind(mailer);
		let calls = 0;
		const flaky = {
			send: (message: Parameters<typeof send>[0]) => {
				calls++;
				if (calls === 2) return Promise.reject(new MailFailure('down'));
				return send(message);
			},
		};
		const withFlaky = { ...ctx, mailer: flaky };
		expect(await submit('contact', contact, withFlaky)).toEqual({ ok: true });
		expect(await submit('contact', contact, withFlaky)).toEqual({ ok: true });
		expect(mailer.sent.filter((m) => m.tags?.['kind'] === 'ack')).toHaveLength(
			1,
		);
	});
});

describe('send failure', () => {
	test('answers send-failed when the operator mail fails, with no acknowledgment', async () => {
		const { ctx, mailer } = setup();
		mailer.failNext(new MailFailure('down'));
		const errors: string[] = [];
		expect(
			await submit('demo', demo, {
				...ctx,
				onError: (stage) => errors.push(stage),
			}),
		).toEqual({ ok: false, code: 'send-failed' });
		expect(errors).toEqual(['operator-mail']);
		expect(mailer.sent).toHaveLength(0);
	});
});

describe('helpers', () => {
	test('inquiryChallenge is scoped to its kind and inquiryDataOf reads a form', async () => {
		const challenge = await inquiryChallenge('demo', {
			captchaSecret: SECRET,
			now: () => NOW,
		});
		expect(challenge.difficulty).toBe(19);
		const form = new FormData();
		form.set('name', 'Ada');
		form.set('file', new Blob(['x']), 'f.txt');
		expect(inquiryDataOf(form)).toEqual({ name: 'Ada' });
	});
});
