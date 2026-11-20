/**
 * RFC 9470: the step-up challenge, `requireAuthentication`, and the
 * `bearer({ authentication })` option that raises it.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { bearer } from './bearer';
import { createJwt } from './jwt';
import { checkAuthentication, requireAuthentication } from './step-up';

const jwt = createJwt({ secret: 'a-secret-of-at-least-thirty-two-bytes!' });
const now = () => Math.floor(Date.now() / 1000);

describe('checkAuthentication', () => {
	test('no requirement passes', () => {
		expect(checkAuthentication({}, {})).toBe(true);
	});

	test('acr: one of the accepted values', () => {
		expect(checkAuthentication({ acr: 'mfa' }, { acr: 'mfa' })).toBe(true);
		expect(checkAuthentication({ acr: 'pwd' }, { acr: 'mfa' })).toBe(false);
		expect(checkAuthentication({}, { acr: ['mfa', 'hwk'] })).toBe(false);
		expect(checkAuthentication({ acr: 'hwk' }, { acr: ['mfa', 'hwk'] })).toBe(
			true,
		);
	});

	test('acr: an order lets a higher level pass', () => {
		const acrOrder = ['pwd', 'mfa', 'hwk'];
		expect(checkAuthentication({ acr: 'hwk' }, { acr: 'mfa', acrOrder })).toBe(
			true,
		);
		expect(checkAuthentication({ acr: 'pwd' }, { acr: 'mfa', acrOrder })).toBe(
			false,
		);
		// a level the order does not know never ranks above anything
		expect(checkAuthentication({ acr: 'x' }, { acr: 'mfa', acrOrder })).toBe(
			false,
		);
	});

	test('maxAge: auth_time must be recent', () => {
		expect(checkAuthentication({ auth_time: now() - 10 }, { maxAge: 60 })).toBe(
			true,
		);
		expect(
			checkAuthentication({ auth_time: now() - 120 }, { maxAge: 60 }),
		).toBe(false);
		expect(checkAuthentication({}, { maxAge: 60 })).toBe(false);
		expect(checkAuthentication({}, { maxAge: 0 })).toBe(false);
	});
});

describe('requireAuthentication', () => {
	const app = alxia()
		.use(bearer({ jwt }))
		.get('/pay', (ctx) => {
			const refused = requireAuthentication(ctx, ctx.user, {
				acr: ['mfa', 'hwk'],
				maxAge: 300,
			});
			return refused ?? ctx.reply(200, 'paid');
		});
	const get = async (claims: Record<string, unknown>) =>
		app.request('/pay', {
			headers: { authorization: `Bearer ${await jwt.sign(claims)}` },
		});

	test('answers the RFC 9470 challenge, with no leak in the body', async () => {
		const response = await get({ sub: 'ada', acr: 'pwd', auth_time: now() });
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_user_authentication", error_description="A stronger or more recent authentication is required", acr_values="mfa hwk", max_age=300',
		);
		expect(await response.json()).toEqual({
			error: 'unauthorized',
			reason: 'insufficient_user_authentication',
		});
	});

	test('passes when acr and auth_time hold', async () => {
		const response = await get({
			sub: 'ada',
			acr: 'mfa',
			auth_time: now() - 5,
		});
		expect(response.status).toBe(200);
	});

	test('a stale auth_time is challenged', async () => {
		const response = await get({
			sub: 'ada',
			acr: 'mfa',
			auth_time: now() - 900,
		});
		expect(response.status).toBe(401);
	});

	test('only the asked parameters appear in the header', async () => {
		const only = alxia()
			.use(bearer({ jwt }))
			.get('/a', (ctx) => {
				return (
					requireAuthentication(ctx, ctx.user, { maxAge: 60 }) ?? ctx.reply(200)
				);
			});
		const response = await only.request('/a', {
			headers: { authorization: `Bearer ${await jwt.sign({ sub: 'x' })}` },
		});
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_user_authentication", error_description="A stronger or more recent authentication is required", max_age=60',
		);
	});

	test('a problem under errors: problem, challenge kept', async () => {
		const p = alxia({ errors: 'problem' })
			.use(bearer({ jwt }))
			.get('/a', (ctx) => {
				return (
					requireAuthentication(ctx, ctx.user, { acr: 'mfa' }) ?? ctx.reply(200)
				);
			});
		const response = await p.request('/a', {
			headers: { authorization: `Bearer ${await jwt.sign({ sub: 'x' })}` },
		});
		expect(response.headers.get('content-type')).toBe(
			'application/problem+json',
		);
		expect(response.headers.get('www-authenticate')).toContain(
			'acr_values="mfa"',
		);
		expect(await response.json()).toMatchObject({
			status: 401,
			reason: 'insufficient_user_authentication',
		});
	});
});

describe('bearer({ authentication })', () => {
	const app = alxia()
		.use(
			bearer({
				jwt,
				authentication: { acr: 'mfa', acrOrder: ['pwd', 'mfa', 'hwk'] },
			}),
		)
		.get('/me', ({ user, reply }) => reply(200, { acr: user.acr ?? null }));

	test('refuses a weaker level with the challenge', async () => {
		const token = await jwt.sign({ acr: 'pwd' });
		const response = await app.request('/me', {
			headers: { authorization: `Bearer ${token}` },
		});
		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="insufficient_user_authentication", error_description="A stronger or more recent authentication is required", acr_values="mfa"',
		);
	});

	test('lets a higher level through, acr, amr and auth_time typed on user', async () => {
		const token = await jwt.sign({
			acr: 'hwk',
			amr: ['hwk'],
			auth_time: now(),
		});
		const response = await app.request('/me', {
			headers: { authorization: `Bearer ${token}` },
		});
		expect(await response.json()).toEqual({ acr: 'hwk' });
	});

	test('an invalid token stays invalid_token, not a step-up', async () => {
		const response = await app.request('/me', {
			headers: { authorization: 'Bearer nope' },
		});
		expect(response.headers.get('www-authenticate')).toBe(
			'Bearer error="invalid_token"',
		);
	});
});
