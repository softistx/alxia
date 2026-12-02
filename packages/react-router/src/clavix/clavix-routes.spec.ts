import { describe, expect, test } from 'bun:test';
import {
	API,
	APP,
	cookiesOf,
	fakeIssuer,
	ISSUER,
	SESSION_SECRET,
} from '../../test/oidc/fake-issuer';
import { OidcEnvError } from '../oidc';
import { clavixRoutes } from './client';
import { isExpiredAnswer, SessionExpired } from './send';

const INTERNAL = 'http://api.internal:3000';

const ENV = {
	CLAVIX_ISSUER: ISSUER,
	CLAVIX_CLIENT_ID: 'app',
	CLAVIX_CLIENT_SECRET: 's3cret',
	CLAVIX_SESSION_SECRET: SESSION_SECRET,
};

/** A fake issuer whose API sits at `INTERNAL` for this server and at `API` for the proofs. */
function setup(
	over: Parameters<typeof fakeIssuer>[0] = {},
	extra: Partial<Parameters<typeof clavixRoutes>[0]> = {},
) {
	const issuer = fakeIssuer({ dpop: true, endSession: true, ...over });
	const reached: string[] = [];
	const clavix = clavixRoutes({
		secure: true,
		api: { publicUrl: API, internalUrl: INTERNAL },
		appOrigin: APP,
		scopes: ['app:api'],
		env: ENV,
		fetch: (url, init) => {
			if (url.startsWith(INTERNAL)) reached.push(url);
			return issuer.fetcher(url.replace(INTERNAL, API), init);
		},
		log: { warn: () => {} },
		...extra,
	});
	return { issuer, clavix, reached };
}

const get = (path: string, init?: RequestInit) =>
	new Request(`${APP}${path}`, init);

/** Signs a user in through the routes; the cookie to send back. */
async function signIn(setupResult: ReturnType<typeof setup>, next = '/orders') {
	const { issuer, clavix } = setupResult;
	const start = await clavix.routes.start.loader({
		request: get(`/auth/clavix?next=${encodeURIComponent(next)}`),
	});
	const pushed = issuer.state.pushed.at(-1) as URLSearchParams;
	issuer.state.nonce = pushed.get('nonce') as string;
	const done = await clavix.routes.callback.loader({
		request: get(
			`/auth/clavix/callback?code=abc&state=${pushed.get('state')}`,
			{
				headers: { cookie: cookiesOf(start) },
			},
		),
	});
	return { start, done, cookie: cookiesOf(done) };
}

describe('the environment', () => {
	test('ready() lists every problem by name in one OidcEnvError, never a value', async () => {
		const { clavix } = setup(
			{},
			{ env: { CLAVIX_ISSUER: 'not a url', CLAVIX_AUDIENCE: 'nope' } },
		);
		const error = await clavix.ready().catch((e: unknown) => e);
		expect(error).toBeInstanceOf(OidcEnvError);
		const problems = (error as OidcEnvError).problems.join('\n');
		expect(problems).toContain('CLAVIX_ISSUER');
		expect(problems).toContain('CLAVIX_CLIENT_ID');
		expect(problems).toContain('CLAVIX_AUDIENCE');
		expect(problems).not.toContain('not a url');
	});

	test('a failure is not cached: a fixed environment is read again', async () => {
		const env: Record<string, string | undefined> = {
			...ENV,
			CLAVIX_ISSUER: undefined,
		};
		const { clavix } = setup({}, { env });
		await expect(clavix.ready()).rejects.toBeInstanceOf(OidcEnvError);
		env['CLAVIX_ISSUER'] = ISSUER;
		await expect(clavix.ready()).resolves.toBeUndefined();
	});

	test('the cookie name defaults to clavix', async () => {
		const { clavix } = setup();
		expect((await clavix.oidc()).names.session).toBe('__Host-clavix');
	});

	test('the API URLs are checked at the factory', () => {
		expect(() =>
			clavixRoutes({ secure: true, api: { publicUrl: 'nope' } }),
		).toThrow(TypeError);
		expect(() =>
			clavixRoutes({
				secure: true,
				api: { publicUrl: API, internalUrl: `${INTERNAL}?a=1` },
			}),
		).toThrow(TypeError);
	});
});

describe('the sign-in', () => {
	test('start pushes the request with PKCE, the API as resource and the scopes', async () => {
		const s = setup();
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix?next=/orders'),
		});
		expect(start.status).toBe(302);
		expect(start.headers.get('location')).toStartWith(`${ISSUER}/authorize`);
		const pushed = s.issuer.state.pushed[0] as URLSearchParams;
		expect(pushed.get('resource')).toBe(`${API}/graphql`);
		expect(pushed.get('scope')).toBe(
			'openid profile email app:api offline_access',
		);
		expect(pushed.get('redirect_uri')).toBe(`${APP}/auth/clavix/callback`);
		expect(pushed.get('code_challenge_method')).toBe('S256');
	});

	test('CLAVIX_AUDIENCE overrides the resource', async () => {
		const s = setup(
			{},
			{ env: { ...ENV, CLAVIX_AUDIENCE: 'https://aud.test/x' } },
		);
		await s.clavix.routes.start.loader({ request: get('/auth/clavix') });
		expect((s.issuer.state.pushed[0] as URLSearchParams).get('resource')).toBe(
			'https://aud.test/x',
		);
	});

	test('the callback sets the sealed cookie and goes to next', async () => {
		const s = setup();
		const { done, cookie } = await signIn(s);
		expect(done.status).toBe(302);
		expect(done.headers.get('location')).toBe('/orders');
		expect(cookie).toContain('__Host-clavix=');
		expect(await s.clavix.hasSession(get('/', { headers: { cookie } }))).toBe(
			true,
		);
		expect(await s.clavix.hasSession(get('/'))).toBe(false);
	});

	test('a cancelled sign-in goes back to the sign-in page without a reference', async () => {
		const s = setup();
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
		});
		const state = (s.issuer.state.pushed[0] as URLSearchParams).get('state');
		const response = await s.clavix.routes.callback.loader({
			request: get(`/auth/clavix/callback?error=access_denied&state=${state}`, {
				headers: { cookie: cookiesOf(start) },
			}),
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			'/sign-in?clavix-error=cancelled',
		);
		expect(response.headers.getSetCookie().join(';')).toContain('Max-Age=0');
	});

	test('a refusal the visitor cannot fix carries a reference that is logged', async () => {
		const warnings: string[] = [];
		const s = setup(
			{},
			{ log: { warn: (line: string) => void warnings.push(line) } },
		);
		const start = await s.clavix.routes.start.loader({
			request: get('/auth/clavix'),
		});
		const response = await s.clavix.routes.callback.loader({
			request: get('/auth/clavix/callback?code=abc&state=wrong', {
				headers: { cookie: cookiesOf(start) },
			}),
		});
		const location = new URL(response.headers.get('location') as string, APP);
		expect(location.searchParams.get('clavix-error')).toBe('generic');
		const reference = location.searchParams.get('ref') as string;
		expect(reference).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
		expect(warnings.join('\n')).toContain(reference);
	});

	test('a callback with no challenge is an expired sign-in', async () => {
		const s = setup();
		const response = await s.clavix.routes.callback.loader({
			request: get('/auth/clavix/callback?code=abc&state=x'),
		});
		expect(response.headers.get('location')).toBe(
			'/sign-in?clavix-error=expired',
		);
	});
});

describe('landing', () => {
	const redirected = async (promise: Promise<unknown>) =>
		(await promise.then(
			() => undefined,
			(error: unknown) => error,
		)) as Response;

	test('provider-only: nothing to say is a document redirect to the start route, next kept', async () => {
		const { clavix } = setup();
		const response = await redirected(
			clavix.landing(get('/sign-in?next=/orders%3Fa%3D1')),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			`/auth/clavix?next=${encodeURIComponent('/orders?a=1')}`,
		);
		expect(response.headers.get('x-remix-reload-document')).toBe('true');
	});

	test('no next gives the bare start route; an unsafe next is dropped', async () => {
		const { clavix } = setup();
		expect(
			(await redirected(clavix.landing(get('/sign-in')))).headers.get(
				'location',
			),
		).toBe('/auth/clavix');
		expect(
			(
				await redirected(clavix.landing(get('/sign-in?next=//evil.test')))
			).headers.get('location'),
		).toBe('/auth/clavix');
	});

	test('a refusal keeps the page, with its notice and reference', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(
			get('/sign-in?clavix-error=generic&ref=ABCD-2345&next=/x'),
		);
		expect(landing.notice).toEqual({ kind: 'generic', reference: 'ABCD-2345' });
		expect(landing.startHref).toBe('/auth/clavix?next=%2Fx');
		expect(landing.endSessionUrl).toBeNull();
	});

	test('an ended session keeps the page', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(get('/sign-in?expired=1&next=/x'));
		expect(landing.notice).toEqual({ kind: 'session-expired' });
	});

	test('other methods keep the page, and so do the app’s own speaking parameters', async () => {
		const { clavix } = setup();
		const other = await clavix.landing(get('/sign-in'), { otherMethods: true });
		expect(other.notice).toBeNull();
		expect(other.startHref).toBe('/auth/clavix');
		const spent = await clavix.landing(get('/sign-in?spent=1'), {
			speakingParams: ['spent'],
		});
		expect(spent.notice).toBeNull();
	});

	test('the signed-out cookie becomes ?signed-out=1 and is cleared', async () => {
		const { clavix } = setup();
		const response = await redirected(
			clavix.landing(
				get('/sign-in?next=/x', {
					headers: { cookie: '__Host-clavix_signed_out=1' },
				}),
			),
		);
		expect(response.headers.get('location')).toBe(
			`/sign-in?signed-out=1&next=${encodeURIComponent('/x')}`,
		);
		expect(response.headers.getSetCookie().join(';')).toContain(
			'__Host-clavix_signed_out=; Max-Age=0',
		);
	});

	test('the signed-out page offers the issuer’s end-session', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(get('/sign-in?signed-out=1'));
		expect(landing.notice).toEqual({ kind: 'signed-out' });
		const url = new URL(landing.endSessionUrl as string);
		expect(url.origin + url.pathname).toBe(`${ISSUER}/end-session`);
		expect(url.searchParams.get('client_id')).toBe('app');
		expect(url.searchParams.get('post_logout_redirect_uri')).toBe(
			`${APP}/sign-in`,
		);
	});

	test('a dead cookie is cleared on the page that stays', async () => {
		const { clavix } = setup();
		const landing = await clavix.landing(
			get('/sign-in?expired=1', {
				headers: { cookie: '__Host-clavix=garbage' },
			}),
		);
		expect(landing.headers.getSetCookie().join(';')).toContain(
			'__Host-clavix=; Max-Age=0',
		);
	});

	test('a signed-in visitor goes to next', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const response = await redirected(
			s.clavix.landing(get('/sign-in?next=/orders', { headers: { cookie } })),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/orders');
	});
});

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
});

describe('relay', () => {
	test('a relay call is signed for the public URL; with no session it is answered 401', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/media/x', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		expect(token).toBeTruthy();
		expect(await s.clavix.relay.tokenOf(get('/media/x'))).toBeNull();

		const seen: Request[] = [];
		const fetch = s.clavix.relay.fetch(async (upstream) => {
			seen.push(upstream);
			return new Response('ok');
		}, request);
		await fetch(
			new Request(`${INTERNAL}/media/x`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(seen[0]?.headers.get('authorization')).toStartWith('DPoP ');
		expect(seen[0]?.headers.get('dpop')).toBeTruthy();

		const refused = await s.clavix.relay.fetch(async () => new Response('no'))(
			new Request(`${INTERNAL}/media/x`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(refused.status).toBe(401);
	});

	test('a live relay finds its user through liveTokenOf, until forget', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/live', { headers: { cookie } });
		const token = (await s.clavix.relay.liveTokenOf(request)) as string;
		const call = () =>
			s.clavix.relay.fetch(async () => new Response('ok'))(
				new Request(`${INTERNAL}/live`, {
					headers: { authorization: `Bearer ${token}` },
				}),
			);
		expect((await call()).status).toBe(200);
		s.clavix.relay.forget(request);
		expect((await call()).status).toBe(401);
	});

	test('a use_dpop_nonce answer is signed again once when the call has no body', async () => {
		const s = setup();
		const { cookie } = await signIn(s);
		const request = get('/m', { headers: { cookie } });
		const token = await s.clavix.relay.tokenOf(request);
		let calls = 0;
		const response = await s.clavix.relay.fetch(async (upstream) => {
			calls += 1;
			return calls === 1
				? new Response(null, { status: 401, headers: { 'dpop-nonce': 'n2' } })
				: new Response(upstream.headers.get('dpop') ? 'signed' : 'bare');
		}, request)(
			new Request(`${INTERNAL}/m`, {
				headers: { authorization: `Bearer ${token}` },
			}),
		);
		expect(calls).toBe(2);
		expect(await response.text()).toBe('signed');
	});
});
