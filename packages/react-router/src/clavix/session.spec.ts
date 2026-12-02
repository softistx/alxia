import { describe, expect, test } from 'bun:test';
import { get, INTERNAL, setup, signIn } from '../../test/clavix/setup';
import { API, APP, ISSUER } from '../../test/oidc/fake-issuer';
import { isExpiredAnswer, SessionExpired } from './send';

describe('the session', () => {
	test('sendOf calls the API at its internal address with a proof for the public URL', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/orders', { headers: { cookie } });
		const send = s.clavix.sendOf(request);
		const response = await send(s.clavix.apiUrl(), {
			method: 'POST',
			body: '{}',
		});
		expect(response.status).toBe(200);
		expect(s.reached).toEqual([`${INTERNAL}/graphql`]);
		const call = s.issuer.state.resource.at(-1);
		expect(call?.authorization).toStartWith('DPoP ');
		expect(call?.claims?.['htu']).toBe(`${API}/graphql`);
		expect((await s.clavix.userOf(request))?.claims.sub).toBe('user-1');
	});

	test('no session throws SessionExpired carrying the answer: a redirect for a GET, a 401 otherwise', async () => {
		const { clavix } = setup();
		const fail = async (request: Request) =>
			(await clavix
				.sendOf(request)(clavix.apiUrl())
				.catch((e: unknown) => e)) as SessionExpired;
		const getError = await fail(get('/orders?page=2'));
		expect(getError).toBeInstanceOf(SessionExpired);
		expect(isExpiredAnswer(getError.answer)).toBe(true);
		expect(getError.answer.headers.get('location')).toBe(
			`/sign-in?next=${encodeURIComponent('/orders?page=2')}&expired=1`,
		);
		const post = (await fail(get('/orders', { method: 'POST' }))).answer;
		expect(post.status).toBe(401);
		expect(await post.json()).toEqual({ code: 'session-expired' });
		expect(isExpiredAnswer(new Response())).toBe(false);
	});

	test('a 401 that remains after the nonce retry forces one refresh; a failed refresh ends the session', async () => {
		const s = setup({ neverSatisfied: true, refreshFails: true });
		const { cookie } = await signIn(s);
		const error = await s.clavix
			.sendOf(get('/orders', { headers: { cookie } }))(s.clavix.apiUrl())
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(SessionExpired);
	});

	test('a 401 is retried once with a refreshed token', async () => {
		const s = setup({ resourceNonce: 'n1' });
		const { cookie } = await signIn(s);
		const response = await s.clavix.sendOf(get('/', { headers: { cookie } }))(
			s.clavix.apiUrl(),
		);
		expect(response.status).toBe(200);
	});

	test('a redirect from the API comes back as it is and the foreign host is never called', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		s.api.reply = () =>
			new Response(null, {
				status: 302,
				headers: { location: 'https://evil.example/steal' },
			});
		const response = await s.clavix.sendOf(
			get('/orders', { headers: { cookie } }),
		)(s.clavix.apiUrl());
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('https://evil.example/steal');
		const calls = s.seen.filter((c) => c.url.startsWith(INTERNAL));
		expect(calls.every((c) => c.redirect === 'manual')).toBe(true);
		expect(s.seen.some((c) => c.url.includes('evil.example'))).toBe(false);
	});

	test('two concurrent calls that both get 401 share one refresh and the session lives', async () => {
		const s = setup({ refuseReusedRefresh: true });
		const { cookie } = await signIn(s);
		const request = get('/orders', { headers: { cookie } });
		const send = s.clavix.sendOf(request);
		let early = 0;
		s.api.reply = () => {
			early += 1;
			return early <= 2 ? new Response(null, { status: 401 }) : undefined;
		};
		const answers = await Promise.all([
			send(s.clavix.apiUrl()),
			send(s.clavix.apiUrl()),
		]);
		expect(answers.map((r) => r.status)).toEqual([200, 200]);
		expect(
			s.issuer.state.tokenGrants.filter((g) => g === 'refresh_token'),
		).toHaveLength(1);
	});

	test('a custom expired answer is used', async () => {
		const { clavix } = setup();
		const error = (await clavix
			.sendOf(get('/'), {
				expired: () => new Response('gone', { status: 410 }),
			})(clavix.apiUrl())
			.catch((e: unknown) => e)) as SessionExpired;
		expect(error.answer.status).toBe(410);
	});

	test('sign-out revokes, clears the cookie, sets the signed-out cookie and leaves for the issuer', async () => {
		const s = setup({ revocation: true });
		const { cookie } = await signIn(s);
		const response = await s.clavix.routes.signOut.action({
			request: get('/sign-out', {
				method: 'POST',
				headers: { cookie, origin: APP },
			}),
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/logout`);
		const cookies = response.headers.getSetCookie().join('\n');
		expect(cookies).toContain('__Host-clavix=; Max-Age=0');
		expect(cookies).toContain('__Host-clavix_signed_out=1; Max-Age=120');
		expect(s.issuer.state.revokeCalls.length).toBeGreaterThan(0);
	});

	test('a cross-site sign-out is refused and a GET only redirects', async () => {
		const s = setup();
		await expect(
			s.clavix.routes.signOut.action({
				request: get('/sign-out', {
					method: 'POST',
					headers: { origin: 'https://evil.test' },
				}),
			}),
		).rejects.toBeDefined();
		const response = await s.clavix.routes.signOut.loader({
			request: get('/sign-out'),
		});
		expect(response.headers.get('location')).toBe('/');
	});

	test('withRefreshedCookies leaves a response without a session alone', async () => {
		const { clavix } = setup();
		const response = new Response('x');
		expect(await clavix.withRefreshedCookies(get('/'), response)).toBe(
			response,
		);
	});

	test('an unreachable API is returned as it is, never a sign-out', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		s.api.status = 503;
		const response = await s.clavix.sendOf(get('/', { headers: { cookie } }))(
			s.clavix.apiUrl(),
		);
		expect(response.status).toBe(503);
		expect(await s.clavix.hasSession(get('/', { headers: { cookie } }))).toBe(
			true,
		);
	});

	test('appOrigin may be a function, and a trailing slash is ignored', async () => {
		for (const appOrigin of [() => APP, `${APP}/`]) {
			const s = setup({}, { appOrigin });
			await s.clavix.routes.start.loader({ request: get('/auth/clavix') });
			expect(
				(s.issuer.state.pushed[0] as URLSearchParams).get('redirect_uri'),
			).toBe(`${APP}/auth/clavix/callback`);
		}
	});
});
