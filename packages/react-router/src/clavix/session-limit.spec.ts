import { describe, expect, test } from 'bun:test';
import { get, setup, signIn } from '../../test/clavix/setup';
import { APP } from '../../test/oidc/fake-issuer';
import { sessionCounter } from '../../test/oidc/limit';
import { OidcError } from '../oidc';
import type { SessionLimit } from '../oidc/session-limit';

const REFUSE: SessionLimit = {
	check: () => ({ allowed: false, retryAfterSeconds: 30 }),
};

async function world(
	sessionLimit: SessionLimit,
	expiresIn = 3600,
	extra: Parameters<typeof setup>[1] = {},
) {
	const app = setup(
		{ expiresIn, revocation: true },
		{ sessionLimit, ...extra },
	);
	const { cookie } = await signIn(app);
	const request = (path = '/orders') => get(path, { headers: { cookie } });
	const signOut = () =>
		app.clavix.routes.signOut.action({
			request: get('/sign-out', {
				method: 'POST',
				headers: { cookie, origin: APP },
			}),
		});
	const refreshes = () =>
		app.issuer.state.tokenCalls.filter((call) => call.grant === 'refresh_token')
			.length;
	return { ...app, request, signOut, refreshes };
}

const failureOf = async (promise: Promise<unknown>) =>
	promise.then(
		() => {
			throw new Error('expected a rejection');
		},
		(error: unknown) => error,
	);

const assertLimited = (error: unknown) => {
	expect(error).toBeInstanceOf(OidcError);
	expect((error as OidcError).code).toBe('rate-limited');
	expect((error as OidcError).transient).toBe(true);
};

describe('clavixRoutes with a sessionLimit', () => {
	test('both calls reach the port, one copy of the session under one key', async () => {
		const { limit, visits } = sessionCounter(5);
		const s = await world(limit, 0);
		await s.clavix.userOf(s.request());
		await s.signOut();
		expect(visits.map((visit) => visit.call)).toEqual(['refresh', 'sign-out']);
		expect(visits[1]?.key).toBe(visits[0]?.key as string);
	});

	test('a refused refresh of an ended token is an outage, not an ended session', async () => {
		const s = await world(REFUSE, 0);
		assertLimited(
			await failureOf(s.clavix.sendOf(s.request())(s.clavix.apiUrl())),
		);
		const page = await s.clavix.landing(s.request('/sign-in?next=%2Forders'));
		expect(page.notice).toEqual({ kind: 'down', reference: null });
		expect(page.headers.getSetCookie()).toEqual([]);
		expect(s.refreshes()).toBe(0);
	});

	test('a 401 whose forced refresh is refused is an outage, not SessionExpired', async () => {
		const s = await world(REFUSE);
		s.api.status = 401;
		assertLimited(
			await failureOf(s.clavix.sendOf(s.request())(s.clavix.apiUrl())),
		);
		expect(s.refreshes()).toBe(0);
	});

	test('the middleware adds no cookie and clears none on a refused refresh', async () => {
		const s = await world(REFUSE, 0);
		const request = s.request();
		await s.clavix.userOf(request);
		const response = await s.clavix.withRefreshedCookies(
			request,
			new Response('ok'),
		);
		expect(response.headers.getSetCookie()).toEqual([]);
	});

	test('a refused sign-out clears the cookie, leaves for end-session and is not a warning', async () => {
		const warned: string[] = [];
		const told: string[] = [];
		const s = await world(REFUSE, 3600, {
			log: {
				warn: (line: string) => warned.push(line),
				info: (line: string) => told.push(line),
			},
		});
		const response = await s.signOut();
		expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
		expect(response.headers.get('location')).toContain('/logout?');
		expect(s.issuer.state.revokeCalls).toEqual([]);
		expect(warned).toEqual([]);
		expect(told).toEqual(['clavix: revocation skipped (rate-limited)']);
	});

	test("the app's own onRevokeError gets the refusal", async () => {
		const failures: OidcError[] = [];
		const s = await world(REFUSE, 3600, {
			onRevokeError: (error) => failures.push(error),
		});
		await s.signOut();
		expect(failures.map((error) => error.code)).toEqual(['rate-limited']);
	});
});
