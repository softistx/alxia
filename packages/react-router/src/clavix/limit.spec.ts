import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';
import { cookiesOf } from '../../test/oidc/fake-issuer';
import { contextAt, counter } from '../../test/oidc/limit';
import type { SignInLimit } from '../oidc/limit';
import { clavixRefusalOf } from './refusal';

const IP = '203.0.113.7';
const REFUSE: SignInLimit = {
	check: () => ({ allowed: false, retryAfterSeconds: 30 }),
};
const context = contextAt(IP);

/** A limit a spec closes after signing in. */
function gate() {
	const state = { open: true };
	const signInLimit: SignInLimit = {
		check: () => (state.open ? { allowed: true } : { allowed: false }),
	};
	return { state, signInLimit };
}

describe('clavixRoutes with a signInLimit', () => {
	test('both routes give the port their step and the address', async () => {
		const { limit, visits } = counter(5);
		const s = setup({}, { signInLimit: limit });
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
			context,
		});
		const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
		s.issuer.state.nonce = pushed.get('nonce') as string;
		const done = await s.clavix.routes.callback.loader({
			request: get(
				`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
				{ headers: { cookie: cookiesOf(start) } },
			),
			context,
		});
		expect(done.status).toBe(302);
		expect(visits).toEqual([
			{ ip: IP, step: 'start' },
			{ ip: IP, step: 'callback' },
		]);
	});

	test('a refused start lands on the sign-in page with next kept, which does not send back', async () => {
		const s = setup({}, { signInLimit: REFUSE });
		const response = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=%2Forders'),
			context,
		});
		expect(response.status).toBe(302);
		const location = response.headers.get('location') as string;
		expect(location).toBe('/sign-in?clavix-error=down&next=%2Forders');
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(s.seen).toEqual([]);
		const page = await s.clavix.landing(get(location));
		expect(page.notice).toEqual({ kind: 'down', reference: null });
		expect(page.startHref).toBe('/auth/clavix?next=%2Forders');
	});

	test('a refused start with no next adds none, and drops an off-site one', async () => {
		const s = setup({}, { signInLimit: REFUSE });
		const plain = await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
			context,
		});
		expect(plain.headers.get('location')).toBe('/sign-in?clavix-error=down');
		const offSite = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=https%3A%2F%2Fevil.test'),
			context,
		});
		expect(offSite.headers.get('location')).toBe(
			'/sign-in?clavix-error=down&next=%2F',
		);
	});

	test('a refused callback keeps the challenge and calls nobody; the same request then succeeds', async () => {
		const { state, signInLimit } = gate();
		const s = setup({}, { signInLimit });
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=%2Forders'),
			context,
		});
		const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
		s.issuer.state.nonce = pushed.get('nonce') as string;
		const request = get(
			`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
			{ headers: { cookie: cookiesOf(start) } },
		);
		state.open = false;
		s.seen.length = 0;
		const refused = await s.clavix.routes.callback.loader({ request, context });
		const location = refused.headers.get('location') as string;
		expect(location).toBe('/sign-in?clavix-error=down');
		expect(refused.headers.getSetCookie()).toEqual([]);
		expect(s.seen).toEqual([]);
		expect((await s.clavix.landing(get(location))).notice?.kind).toBe('down');
		state.open = true;
		const done = await s.clavix.routes.callback.loader({ request, context });
		expect(done.headers.get('location')).toBe('/orders');
	});

	test('a step-up start is counted, and a signed-in visitor refused it stays on the notice', async () => {
		const { state, signInLimit } = gate();
		const s = setup(
			{},
			{ signInLimit, stepUp: { acrValues: ['urn:clavix:acr:mfa'] } },
		);
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=%2Forders'),
			context,
		});
		const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
		s.issuer.state.nonce = pushed.get('nonce') as string;
		const done = await s.clavix.routes.callback.loader({
			request: get(
				`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
				{ headers: { cookie: cookiesOf(start) } },
			),
			context,
		});
		state.open = false;
		s.seen.length = 0;
		const refused = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?step-up=1&next=%2Fsecurity', {
				headers: { cookie: cookiesOf(done) },
			}),
			context,
		});
		const location = refused.headers.get('location') as string;
		expect(location).toBe('/sign-in?clavix-error=down&next=%2Fsecurity');
		expect(s.seen).toEqual([]);
		const page = await s.clavix.landing(
			get(location, { headers: { cookie: cookiesOf(done) } }),
		);
		expect(page.notice?.kind).toBe('down');
	});

	test('a prefetch of start is not counted', async () => {
		const { limit, visits } = counter(1);
		const s = setup({}, { signInLimit: limit });
		const response = await s.clavix.routes.start.loader({
			request: get('/auth/clavix', {
				headers: { 'sec-purpose': 'prefetch' },
			}),
			context,
		});
		expect(response.status).toBe(503);
		expect(visits).toEqual([]);
	});

	test('without the loader’s context both routes throw', async () => {
		const s = setup({}, { signInLimit: REFUSE });
		await expect(
			s.clavix.routes.start.loader({ request: get('/auth/clavix') }),
		).rejects.toThrow('whole args');
		const started = setup();
		const start = await started.clavix.routes.start.loader({
			request: get('/auth/clavix'),
		});
		const pushed = started.issuer.state.pushed.at(-1) as URLSearchParams;
		await expect(
			s.clavix.routes.callback.loader({
				request: get(
					`/auth/clavix/callback?code=a&state=${pushed.get('state')}`,
					{ headers: { cookie: cookiesOf(start) } },
				),
			}),
		).rejects.toThrow('whole args');
	});

	test('forged callbacks spend nothing, so the real one still succeeds', async () => {
		const { limit, visits } = counter(1);
		const s = setup({}, { signInLimit: limit });
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=%2Forders'),
			context,
		});
		const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
		s.issuer.state.nonce = pushed.get('nonce') as string;
		for (let attempt = 0; attempt < 5; attempt += 1) {
			await s.clavix.routes.callback.loader({
				request: get('/auth/clavix/callback?code=a&state=b'),
				context,
			});
		}
		const done = await s.clavix.routes.callback.loader({
			request: get(
				`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
				{ headers: { cookie: cookiesOf(start) } },
			),
			context,
		});
		expect(done.headers.get('location')).toBe('/orders');
		expect(visits.filter((visit) => visit.step === 'callback')).toHaveLength(1);
	});

	test('a cross-site image on the start route is a 403, not counted', async () => {
		const { limit, visits } = counter(1);
		const s = setup({}, { signInLimit: limit });
		const response = await s.clavix.routes.start.loader({
			request: get('/auth/clavix', {
				headers: {
					'sec-fetch-site': 'cross-site',
					'sec-fetch-mode': 'no-cors',
					'sec-fetch-dest': 'image',
				},
			}),
			context,
		});
		expect(response.status).toBe(403);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(visits).toEqual([]);
		expect(s.seen).toEqual([]);
	});

	test('a refused step-up callback keeps its next', async () => {
		const { state, signInLimit } = gate();
		const s = setup(
			{},
			{ signInLimit, stepUp: { acrValues: ['urn:clavix:acr:mfa'] } },
		);
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?step-up=1&next=%2Fsecurity'),
			context,
		});
		const pushed = s.issuer.state.pushed.at(-1) as URLSearchParams;
		state.open = false;
		const refused = await s.clavix.routes.callback.loader({
			request: get(
				`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
				{ headers: { cookie: cookiesOf(start) } },
			),
			context,
		});
		expect(refused.headers.get('location')).toBe(
			'/sign-in?clavix-error=down&next=%2Fsecurity',
		);
		expect(refused.headers.getSetCookie()).toEqual([]);
	});

	test('a rate-limited refusal is logged as info, any other as a warning', async () => {
		const warned: string[] = [];
		const informed: string[] = [];
		const s = setup(
			{},
			{
				signInLimit: REFUSE,
				log: {
					warn: (line: string) => warned.push(line),
					info: (line: string) => informed.push(line),
				},
			},
		);
		await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
			context,
		});
		expect(warned).toEqual([]);
		expect(informed).toHaveLength(1);
		expect(informed[0]).toContain('rate-limited');
		await s.clavix.routes.callback.loader({
			request: get('/auth/clavix/callback?code=a&state=b'),
			context,
		});
		expect(warned).toHaveLength(1);
		expect(informed).toHaveLength(1);
	});

	test('a logger with no info gets no warning for a rate-limited refusal', async () => {
		const warned: string[] = [];
		const s = setup(
			{},
			{
				signInLimit: REFUSE,
				log: { warn: (line: string) => warned.push(line) },
			},
		);
		const response = await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
			context,
		});
		expect(response.status).toBe(302);
		expect(warned).toEqual([]);
	});

	test('without a limit nothing needs a context', async () => {
		const s = setup();
		const { done } = await signIn(s);
		expect(done.headers.get('location')).toBe('/orders');
	});

	test('the refusal is the “down” sentence', () => {
		expect(clavixRefusalOf('rate-limited', '')).toBe('down');
	});
});
