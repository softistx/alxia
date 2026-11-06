import { describe, expect, test } from 'bun:test';
import { sessionCookies } from './cookies';
import {
	type SocialOutcome,
	type SocialRoutesOptions,
	socialRoutes,
} from './social';

const cookies = sessionCookies({
	session: 'app_session',
	challenge: 'app_challenge',
	secure: false,
});

function setup(
	outcome: SocialOutcome = {
		kind: 'session',
		token: 'tok',
		expiresAt: new Date(Date.now() + 3600_000),
	},
	overrides: Partial<SocialRoutesOptions<{ id: number }>> = {},
) {
	const calls: unknown[] = [];
	const returned: unknown[] = [];
	const social = socialRoutes<{ id: number }>({
		providers: ['google', 'github'],
		flowCookie: { secure: false },
		start: async (provider, ctx) => {
			calls.push(['start', provider, ctx.returnTo, ctx.context]);
			return { url: `https://idp.test/${provider}?state=s1`, flow: 'flow 1' };
		},
		complete: async (input, ctx) => {
			calls.push(['complete', input, ctx.context]);
			returned.push(ctx.returnTo);
			return outcome;
		},
		cookies,
		...overrides,
	});
	return { social, calls, returned };
}

const args = (path: string, provider: string | undefined, cookie?: string) => ({
	request: new Request(`http://app.test${path}`, {
		headers: cookie ? { cookie } : {},
	}),
	params: { provider },
	context: { id: 7 },
});
const setCookies = (r: Response) => r.headers.getSetCookie();

describe('socialRoutes().start', () => {
	test('sets the flow cookie and redirects to the provider', async () => {
		const { social, calls } = setup();
		const response = await social.start(
			args('/auth/google?next=/orders', 'google'),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			'https://idp.test/google?state=s1',
		);
		expect(setCookies(response)).toEqual([
			'social_flow=r1.L29yZGVycw.flow%201; Max-Age=600; Path=/auth; HttpOnly; SameSite=Lax',
		]);
		expect(calls).toEqual([['start', 'google', '/orders', { id: 7 }]]);
	});

	test('a next of / keeps the bare token in the cookie', async () => {
		const { social } = setup();
		const response = await social.start(args('/auth/google?next=/', 'google'));
		expect(setCookies(response)).toEqual([
			'social_flow=flow%201; Max-Age=600; Path=/auth; HttpOnly; SameSite=Lax',
		]);
	});

	test('an unsafe next becomes /, and secure prefixes the cookie', async () => {
		const { social, calls } = setup(undefined, {
			flowCookie: { secure: true, name: 'f', seconds: 60 },
		});
		const response = await social.start(
			args('/auth/github?next=//evil.test', 'github'),
		);
		expect(setCookies(response)).toEqual([
			'__Secure-f=flow%201; Max-Age=60; Path=/auth; HttpOnly; Secure; SameSite=Lax',
		]);
		expect((calls[0] as unknown[])[2]).toBe('/');
	});

	test('an unknown or missing provider is a 404 and nothing is called', async () => {
		const { social, calls } = setup();
		for (const provider of ['facebook', undefined, '__proto__']) {
			const thrown = await social
				.start(args('/auth/x', provider))
				.catch((e) => e);
			expect(thrown).toBeInstanceOf(Response);
			expect(thrown.status).toBe(404);
		}
		expect(calls).toEqual([]);
	});
});

describe('socialRoutes().callback', () => {
	const cb = '/auth/google/callback?code=c&state=s1';
	const withFlow = 'social_flow=flow%201';

	test('a session: the API token goes in the app cookie, the flow cookie is cleared', async () => {
		const { social, calls } = setup({
			kind: 'session',
			token: 'tok',
			expiresAt: new Date(Date.now() + 3600_000),
			returnTo: '/orders',
		});
		const response = await social.callback(args(cb, 'google', withFlow));
		expect(response.headers.get('location')).toBe('/orders');
		const [flow, session] = setCookies(response);
		expect(flow).toBe(
			'social_flow=; Max-Age=0; Path=/auth; HttpOnly; SameSite=Lax',
		);
		expect(session).toStartWith('app_session=');
		expect(session).toContain('tok');
		expect(calls).toEqual([
			[
				'complete',
				{
					provider: 'google',
					callbackUrl: `http://app.test${cb}`,
					flow: 'flow 1',
				},
				{ id: 7 },
			],
		]);
	});

	test('a session with an unsafe returnTo lands on /', async () => {
		const { social } = setup({
			kind: 'session',
			token: 't',
			expiresAt: new Date(Date.now() + 1000),
			returnTo: 'https://evil.test',
		});
		const response = await social.callback(args(cb, 'google', withFlow));
		expect(response.headers.get('location')).toBe('/');
	});

	test('a second factor: the challenge cookie is set and the 2FA page is next', async () => {
		const { social } = setup({
			kind: 'secondFactor',
			challenge: 'chal',
			returnTo: '/orders',
		});
		const response = await social.callback(args(cb, 'google', withFlow));
		expect(response.headers.get('location')).toBe(
			'/sign-in/second-factor?next=%2Forders',
		);
		const [flow, challenge] = setCookies(response);
		expect(flow).toStartWith('social_flow=; Max-Age=0');
		expect(challenge).toStartWith('app_challenge=chal');
	});

	test('an error goes to the sign-in page with its code, flow cookie cleared', async () => {
		const { social } = setup({ kind: 'error', code: 'STATE_MISMATCH' });
		const response = await social.callback(args(cb, 'google', withFlow));
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=STATE_MISMATCH',
		);
		expect(setCookies(response)).toHaveLength(1);
		expect(setCookies(response)[0]).toStartWith('social_flow=; Max-Age=0');
	});

	test('an error outcome carries its params next to the code', async () => {
		const { social } = setup({
			kind: 'error',
			code: 'auth.errors.too-many-attempts',
			params: { minutes: 5, retryAfter: 300, skipped: undefined, error: 'x' },
		});
		const response = await social.callback(args(cb, 'google', withFlow));
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=auth.errors.too-many-attempts&minutes=5&retryAfter=300',
		);
	});

	test('no flow cookie: flow_missing, and the API is not called', async () => {
		const { social, calls } = setup();
		const response = await social.callback(args(cb, 'google'));
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=flow_missing',
		);
		expect(calls).toEqual([]);
	});

	test('a flow cookie the API refuses (state mismatch) is the API outcome, passed through', async () => {
		const { social, calls } = setup({
			kind: 'error',
			code: 'SOCIAL_STATE_INVALID',
		});
		const response = await social.callback(
			args(cb, 'google', 'social_flow=forged'),
		);
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=SOCIAL_STATE_INVALID',
		);
		expect((calls[0] as unknown[][])[1]).toMatchObject({ flow: 'forged' });
	});

	test('an unknown provider is a 404 before anything is read', async () => {
		const { social, calls } = setup();
		const thrown = await social
			.callback(args(cb, 'facebook', withFlow))
			.catch((e) => e);
		expect(thrown.status).toBe(404);
		expect(calls).toEqual([]);
	});

	test('paths, base and error parameter are the app’s', async () => {
		const { social } = setup(
			{ kind: 'error', code: 'X' },
			{ paths: { signIn: '/login', base: '/oauth' }, errorParam: 'e' },
		);
		const response = await social.callback(args(cb, 'google', 'social_flow=f'));
		expect(response.headers.get('location')).toBe('/login?e=X');
		expect(setCookies(response)[0]).toContain('Path=/oauth');
	});

	test('a path that is not of this site throws a TypeError', () => {
		expect(() =>
			setup(undefined, { paths: { signIn: '//evil.test' } }),
		).toThrow(TypeError);
	});
});

describe('socialRoutes() review cases', () => {
	const cb = '/auth/google/callback';
	const withFlow = 'social_flow=f';
	const land = async (
		outcome: SocialOutcome,
		overrides: Partial<SocialRoutesOptions<{ id: number }>> = {},
	) => {
		const { social } = setup(outcome, overrides);
		return social.callback(args(cb, 'google', withFlow));
	};

	test('a session with a past or unreadable end is an error outcome', async () => {
		for (const expiresAt of [new Date(Date.now() - 1000), 'not a date']) {
			const response = await land({ kind: 'session', token: 't', expiresAt });
			expect(response.headers.get('location')).toBe(
				'/sign-in?error=invalid_session',
			);
			expect(setCookies(response)).toHaveLength(1);
		}
	});

	test('an empty token or an empty challenge is an error outcome', async () => {
		const future = new Date(Date.now() + 60_000);
		const a = await land({ kind: 'session', token: '', expiresAt: future });
		const b = await land({ kind: 'secondFactor', challenge: '' });
		expect(a.headers.get('location')).toBe('/sign-in?error=invalid_session');
		expect(b.headers.get('location')).toBe('/sign-in?error=invalid_session');
	});

	test('a session landing clears the challenge cookie', async () => {
		const response = await land({
			kind: 'session',
			token: 't',
			expiresAt: new Date(Date.now() + 60_000),
		});
		const all = setCookies(response);
		expect(all).toHaveLength(3);
		expect(all.some((c) => c.startsWith('app_challenge=; Max-Age=0'))).toBe(
			true,
		);
	});

	test('a second factor with no challenge cookie in the app is an error outcome', async () => {
		const response = await land(
			{ kind: 'secondFactor', challenge: 'c' },
			{ cookies: sessionCookies({ session: 'app_session', secure: false }) },
		);
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=invalid_session',
		);
	});

	test('a complete that throws propagates', async () => {
		const { social } = setup(undefined, {
			complete: async () => {
				throw new Error('api down');
			},
		});
		await expect(social.callback(args(cb, 'google', withFlow))).rejects.toThrow(
			'api down',
		);
	});

	test('secure: true prefixes the flow cookie and the clearing cookie is Secure', async () => {
		const { social } = setup(
			{ kind: 'error', code: 'X' },
			{ flowCookie: { secure: true } },
		);
		expect(social.flowCookieName).toBe('__Secure-social_flow');
		const response = await social.callback(
			args(cb, 'google', '__Secure-social_flow=f'),
		);
		expect(setCookies(response)[0]).toContain('Secure');
		expect(setCookies(response)[0]).toStartWith(
			'__Secure-social_flow=; Max-Age=0',
		);
	});

	test('start without ?next sends returnTo "/"', async () => {
		const { social, calls } = setup();
		await social.start(args('/auth/google', 'google'));
		expect((calls[0] as unknown[])[2]).toBe('/');
	});

	test('flowCookie is validated at call time', () => {
		for (const flowCookie of [
			{ secure: false, name: 'a b' },
			{ secure: false, name: '__Host-x' },
			{ secure: false, seconds: 0 },
			{ secure: false, seconds: Number.NaN },
		]) {
			expect(() => setup(undefined, { flowCookie })).toThrow(
				/socialRoutes\(\): flowCookie/,
			);
		}
	});
});

describe('socialRoutes() keeps the returnTo between start and callback', () => {
	const cb = '/auth/google/callback?code=c&state=s1';
	/** The Cookie header a browser sends back after `start`. */
	const cookieAfterStart = async (
		social: ReturnType<typeof setup>['social'],
		next: string,
	) => {
		const started = await social.start(
			args(`/auth/google?next=${encodeURIComponent(next)}`, 'google'),
		);
		return setCookies(started)[0]?.split(';')[0] ?? '';
	};

	test('a session lands on the next the visitor started with, in the one flow cookie', async () => {
		const { social, calls, returned } = setup();
		const started = await social.start(
			args('/auth/google?next=/items', 'google'),
		);
		expect(setCookies(started)).toHaveLength(1);
		const cookie = setCookies(started)[0]?.split(';')[0] ?? '';
		const response = await social.callback(args(cb, 'google', cookie));
		expect(response.headers.get('location')).toBe('/items');
		expect(returned).toEqual(['/items']);
		expect((calls[1] as unknown[][])[1]).toMatchObject({ flow: 'flow 1' });
	});

	test('a hostile next stays refused: the default is where it lands', async () => {
		const { social, returned } = setup();
		const cookie = await cookieAfterStart(social, '//evil.test');
		const response = await social.callback(args(cb, 'google', cookie));
		expect(response.headers.get('location')).toBe('/');
		expect(returned).toEqual(['/']);
	});

	test('a second factor carries it', async () => {
		const { social } = setup({ kind: 'secondFactor', challenge: 'chal' });
		const cookie = await cookieAfterStart(social, '/items');
		const response = await social.callback(args(cb, 'google', cookie));
		expect(response.headers.get('location')).toBe(
			'/sign-in/second-factor?next=%2Fitems',
		);
	});

	test('the outcome’s own returnTo wins', async () => {
		const { social } = setup({
			kind: 'session',
			token: 't',
			expiresAt: new Date(Date.now() + 1000),
			returnTo: '/own',
		});
		const cookie = await cookieAfterStart(social, '/items');
		const response = await social.callback(args(cb, 'google', cookie));
		expect(response.headers.get('location')).toBe('/own');
	});

	test('a flow cookie written before this field is still read', async () => {
		const { social, calls, returned } = setup();
		const response = await social.callback(
			args(cb, 'google', 'social_flow=flow%201'),
		);
		expect(response.headers.get('location')).toBe('/');
		expect(returned).toEqual(['/']);
		expect((calls[0] as unknown[][])[1]).toMatchObject({ flow: 'flow 1' });
	});
});

describe('socialRoutes().callback reads a hand-built flow cookie', () => {
	const cb = '/auth/google/callback?code=c&state=s1';
	const b64 = (text: string | Uint8Array) =>
		Buffer.from(text).toString('base64url');
	const rows: [string, string, string, string][] = [
		['a safe path', `r1.${b64('/items')}.flow`, 'flow', '/items'],
		['a protocol-relative path', `r1.${b64('//evil.test')}.flow`, 'flow', '/'],
		['an absolute URL', `r1.${b64('https://evil.test')}.flow`, 'flow', '/'],
		['a backslash', `r1.${b64('/a\\b')}.flow`, 'flow', '/'],
		['a control character', `r1.${b64('/a\u0001b')}.flow`, 'flow', '/'],
		['a path that is not base64url', 'r1.!!!.flow', 'flow', '/'],
		['no second dot: the whole value is the flow', 'r1.x', 'r1.x', '/'],
		['an empty path: the whole value is the flow', 'r1..flow', 'r1..flow', '/'],
		[
			'invalid UTF-8 bytes',
			`r1.${b64(new Uint8Array([0xff, 0xfe]))}.flow`,
			'flow',
			'/',
		],
		[
			'dots in the flow are the flow',
			`r1.${b64('/items')}.a.b`,
			'a.b',
			'/items',
		],
	];

	test.each(rows)('%s', async (_name, cookie, flow, returnTo) => {
		const { social, calls, returned } = setup();
		const response = await social.callback(
			args(cb, 'google', `social_flow=${cookie}`),
		);
		expect(response.status).toBe(302);
		expect((calls[0] as unknown[][])[1]).toMatchObject({ flow });
		expect(returned).toEqual([returnTo]);
	});
});

describe('socialRoutes() links a provider to a signed-in account', () => {
	const cb = '/auth/google/callback?code=c&state=s1';
	const linkSetup = (
		outcome: SocialOutcome,
		overrides: Partial<SocialRoutesOptions<{ id: number }>> = {},
	) => {
		const kinds: unknown[] = [];
		const flows: string[] = [];
		const linkCalls: unknown[] = [];
		const made = setup(outcome, {
			linkStart: async (provider, ctx) => {
				linkCalls.push([provider, ctx.returnTo, ctx.context]);
				return { url: `https://idp.test/${provider}?state=l1`, flow: 'flow 2' };
			},
			complete: async (input, ctx) => {
				flows.push(input.flow);
				kinds.push([ctx.kind, ctx.returnTo]);
				return outcome;
			},
			...overrides,
		});
		return { ...made, kinds, flows, linkCalls };
	};
	const cookieOf = (r: Response) => setCookies(r)[0]?.split(';')[0] ?? '';

	test('link start keeps the kind in the flow cookie with the same attributes', async () => {
		const { social, linkCalls } = linkSetup({ kind: 'linked' });
		const response = await social.link(
			args('/auth/google/link?next=/account', 'google'),
		);
		expect(response.headers.get('location')).toBe(
			'https://idp.test/google?state=l1',
		);
		expect(setCookies(response)).toEqual([
			'social_flow=r2.l.L2FjY291bnQ.flow%202; Max-Age=600; Path=/auth; HttpOnly; SameSite=Lax',
		]);
		expect(linkCalls).toEqual([['google', '/account', { id: 7 }]]);
	});

	test('start, callback, linked: lands on returnTo with the state param; complete sees the kind', async () => {
		const { social, kinds } = linkSetup({ kind: 'linked' });
		const started = await social.link(
			args('/auth/google/link?next=/account', 'google'),
		);
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe('/account?social=linked');
		expect(setCookies(response)).toHaveLength(1);
		expect(setCookies(response)[0]).toStartWith('social_flow=; Max-Age=0');
		expect(kinds).toEqual([['link', '/account']]);
	});

	test('the outcome returnTo wins, is checked, and keeps its own query', async () => {
		const own = linkSetup({ kind: 'linked', returnTo: '/own?tab=2' });
		const a = await own.social.callback(
			args(cb, 'google', cookieOf(await own.social.link(args('/x', 'google')))),
		);
		expect(a.headers.get('location')).toBe('/own?tab=2&social=linked');
		const evil = linkSetup({ kind: 'linked', returnTo: '//evil.test' });
		const b = await evil.social.callback(
			args(
				cb,
				'google',
				cookieOf(await evil.social.link(args('/x', 'google'))),
			),
		);
		expect(b.headers.get('location')).toBe('/?social=linked');
	});

	test('no returnTo: the configured link landing and parameter', async () => {
		const { social } = linkSetup(
			{ kind: 'linked' },
			{ paths: { linked: '/account' }, socialParam: 'linked' },
		);
		const started = await social.link(args('/auth/google/link', 'google'));
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe('/account?linked=linked');
	});

	test('a link error lands on the link landing, not on the sign-in page', async () => {
		const { social } = linkSetup(
			{ kind: 'error', code: 'ALREADY_LINKED' },
			{ paths: { linked: '/account' } },
		);
		const started = await social.link(args('/auth/google/link', 'google'));
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe(
			'/account?error=ALREADY_LINKED',
		);
		expect(setCookies(response)[0]).toStartWith('social_flow=; Max-Age=0');
	});

	test('a link error without paths.linked lands on the kept returnTo', async () => {
		const { social } = linkSetup({ kind: 'error', code: 'X' });
		const started = await social.link(
			args('/auth/google/link?next=/account', 'google'),
		);
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe('/account?error=X');
	});

	test('an old cookie is still a sign-in, and a sign-in error still goes to /sign-in', async () => {
		const { social, kinds } = linkSetup({ kind: 'error', code: 'E' });
		const response = await social.callback(
			args(cb, 'google', 'social_flow=flow%201'),
		);
		expect(kinds).toEqual([['signIn', '/']]);
		expect(response.headers.get('location')).toBe('/sign-in?error=E');
		const r1 = await social.callback(
			args(
				cb,
				'google',
				`social_flow=r1.${Buffer.from('/a').toString('base64url')}.f`,
			),
		);
		expect(kinds[1]).toEqual(['signIn', '/a']);
		expect(r1.status).toBe(302);
	});

	test('a malformed kind is a sign-in with the value whole as the flow', async () => {
		const path = Buffer.from('/account').toString('base64url');
		for (const value of [
			`r2.x.${path}.f`,
			`r2.l`,
			`r2.l.${path}`,
			`r2..${path}.f`,
		]) {
			const { social, kinds, flows } = linkSetup({ kind: 'error', code: 'E' });
			const response = await social.callback(
				args(cb, 'google', `social_flow=${value}`),
			);
			expect(kinds).toEqual([['signIn', '/']]);
			expect(flows).toEqual([value]);
			expect(response.headers.get('location')).toBe('/sign-in?error=E');
		}
	});

	test('a linked outcome in a sign-in flow is an error on the sign-in page', async () => {
		const { social } = linkSetup({ kind: 'linked' });
		const response = await social.callback(
			args(cb, 'google', 'social_flow=flow%201'),
		);
		expect(response.headers.get('location')).toBe(
			'/sign-in?error=invalid_session',
		);
	});

	test('an error outcome of a link flow carries its params on the link landing', async () => {
		const { social } = linkSetup({
			kind: 'error',
			code: 'too-many',
			params: { minutes: 5, social: 'x' },
		});
		const started = await social.link(
			args('/auth/google/link?next=/a', 'google'),
		);
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe(
			'/a?error=too-many&minutes=5',
		);
	});

	test('a session outcome in a link flow is an error on the link landing', async () => {
		const { social } = linkSetup({
			kind: 'session',
			token: 't',
			expiresAt: new Date(Date.now() + 1000),
		});
		const started = await social.link(
			args('/auth/google/link?next=/a', 'google'),
		);
		const response = await social.callback(
			args(cb, 'google', cookieOf(started)),
		);
		expect(response.headers.get('location')).toBe('/a?error=invalid_session');
		expect(setCookies(response)).toHaveLength(1);
	});

	test('link is a 404 for an unknown provider, and refuses when linkStart is not given', async () => {
		const { social, linkCalls } = linkSetup({ kind: 'linked' });
		const thrown = await social.link(args('/x', 'facebook')).catch((e) => e);
		expect(thrown.status).toBe(404);
		expect(linkCalls).toEqual([]);
		const { social: plain } = setup();
		const none = await plain.link(args('/x', 'google')).catch((e) => e);
		expect(none.status).toBe(404);
	});

	test('a linkStart that throws a redirect (no session) propagates and sets no cookie', async () => {
		const redirect = new Response(null, {
			status: 302,
			headers: { location: '/sign-in' },
		});
		const { social } = linkSetup(
			{ kind: 'linked' },
			{
				linkStart: async () => {
					throw redirect;
				},
			},
		);
		expect(await social.link(args('/x', 'google')).catch((e) => e)).toBe(
			redirect,
		);
	});
});

describe('socialRoutes().link refuses a request from another site', () => {
	const linkCalls: unknown[] = [];
	const make = (overrides: Partial<SocialRoutesOptions<{ id: number }>> = {}) =>
		setup(
			{ kind: 'linked' },
			{
				linkStart: async (provider, ctx) => {
					linkCalls.push([provider, ctx.returnTo]);
					return { url: `https://idp.test/${provider}?state=l1`, flow: 'f' };
				},
				paths: { linked: '/account' },
				...overrides,
			},
		).social;
	const from = (site: string | undefined, path = '/auth/google/link') => ({
		request: new Request(`http://app.test${path}`, {
			headers: site === undefined ? {} : { 'sec-fetch-site': site },
		}),
		params: { provider: 'google' },
		context: { id: 7 },
	});

	test('cross-site: lands on the link landing with the code, calls nothing, sets no cookie', async () => {
		linkCalls.length = 0;
		const response = await make().link(from('cross-site'));
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			'/account?error=social_cross_site',
		);
		expect(setCookies(response)).toEqual([]);
		expect(linkCalls).toEqual([]);
	});

	test('same-site (a sibling subdomain) is refused too', async () => {
		linkCalls.length = 0;
		const response = await make().link(from('same-site'));
		expect(response.headers.get('location')).toBe(
			'/account?error=social_cross_site',
		);
		expect(linkCalls).toEqual([]);
	});

	test('the refusal lands on the kept ?next when not /, and crossSiteCode renames the code', async () => {
		const response = await make({ crossSiteCode: 'nope' }).link(
			from('cross-site', '/auth/google/link?next=/settings'),
		);
		expect(response.headers.get('location')).toBe('/settings?error=nope');
	});

	test('an unknown value is refused', async () => {
		linkCalls.length = 0;
		const response = await make().link(from('bogus'));
		expect(response.headers.get('location')).toBe(
			'/account?error=social_cross_site',
		);
		expect(linkCalls).toEqual([]);
	});

	test('a refusal sends no Set-Cookie even with a flow cookie on the request', async () => {
		const response = await make().link({
			request: new Request('http://app.test/auth/google/link', {
				headers: {
					'sec-fetch-site': 'cross-site',
					cookie: 'social_flow=flow%201',
				},
			}),
			params: { provider: 'google' },
			context: { id: 7 },
		});
		expect(setCookies(response)).toEqual([]);
	});

	test('an off-site ?next lands on paths.linked, not off the site', async () => {
		const response = await make().link(
			from('cross-site', '/auth/google/link?next=//evil.test'),
		);
		expect(response.headers.get('location')).toBe(
			'/account?error=social_cross_site',
		);
		const bare = await make({ paths: {} }).link(
			from('cross-site', '/auth/google/link?next=//evil.test'),
		);
		expect(bare.headers.get('location')).toBe('/?error=social_cross_site');
	});

	test.each([
		['same-origin', 'same-origin'],
		['none', 'none'],
		['a missing header', undefined],
	])('%s starts the link', async (_name, site) => {
		linkCalls.length = 0;
		const response = await make().link(from(site));
		expect(response.headers.get('location')).toBe(
			'https://idp.test/google?state=l1',
		);
		expect(linkCalls).toEqual([['google', '/']]);
	});

	test('start (sign-in) is not guarded', async () => {
		const response = await setup().social.start(
			from('cross-site', '/auth/google'),
		);
		expect(response.headers.get('location')).toBe(
			'https://idp.test/google?state=s1',
		);
	});

	test('an unknown provider is still a 404 before the check', async () => {
		const thrown = await make()
			.link({ ...from('cross-site'), params: { provider: 'x' } })
			.catch((e) => e);
		expect(thrown.status).toBe(404);
	});
});

describe('socialRoutes() link and sign-in rules, pinned', () => {
	const cb = '/auth/google/callback?code=c&state=s1';
	const b64 = (text: string) => Buffer.from(text).toString('base64url');
	const run = async (
		outcome: SocialOutcome,
		cookie: string,
		overrides: Partial<SocialRoutesOptions<{ id: number }>> = {},
	) => {
		const seen: unknown[] = [];
		const { social } = setup(outcome, {
			complete: async (_i, ctx) => {
				seen.push(ctx.kind);
				return outcome;
			},
			linkStart: async () => ({ url: 'https://idp.test/x', flow: 'f' }),
			...overrides,
		});
		const response = await social.callback(
			args(cb, 'google', `social_flow=${cookie}`),
		);
		return { response, seen };
	};
	const location = (r: Response) => r.headers.get('location');

	test('a linked outcome with a challenge in a sign-in flow sets no challenge cookie', async () => {
		const { response } = await run(
			{ kind: 'linked', challenge: 'c' } as unknown as SocialOutcome,
			'flow%201',
		);
		expect(location(response)).toBe('/sign-in?error=invalid_session');
		expect(setCookies(response)).toHaveLength(1);
		expect(setCookies(response).join()).not.toContain('app_challenge');
	});

	test('success: the outcome returnTo, else the kept ?next, else paths.linked', async () => {
		const paths = { linked: '/account' };
		const kept = `r2.l.${b64('/kept')}.f`;
		const bare = `r2.l.${b64('/')}.f`;
		const a = await run({ kind: 'linked', returnTo: '/own' }, kept, { paths });
		const b = await run({ kind: 'linked' }, kept, { paths });
		const c = await run({ kind: 'linked' }, bare, { paths });
		expect(location(a.response)).toBe('/own?social=linked');
		expect(location(b.response)).toBe('/kept?social=linked');
		expect(location(c.response)).toBe('/account?social=linked');
	});

	test('error: the kept ?next, else paths.linked', async () => {
		const paths = { linked: '/account' };
		const a = await run(
			{ kind: 'error', code: 'E' },
			`r2.l.${b64('/kept')}.f`,
			{ paths },
		);
		const b = await run({ kind: 'error', code: 'E' }, `r2.l.${b64('/')}.f`, {
			paths,
		});
		expect(location(a.response)).toBe('/kept?error=E');
		expect(location(b.response)).toBe('/account?error=E');
	});

	test('a well-formed link cookie with an unsafe path lands on /, success and error', async () => {
		const cookie = `r2.l.${b64('//evil')}.f`;
		const ok = await run({ kind: 'linked' }, cookie);
		const bad = await run({ kind: 'error', code: 'E' }, cookie);
		expect(location(ok.response)).toBe('/?social=linked');
		expect(location(bad.response)).toBe('/?error=E');
	});

	test('a kept returnTo with a query and a fragment composes with the parameter', async () => {
		const cookie = `r2.l.${b64('/account?tab=2#keys')}.f`;
		const ok = await run({ kind: 'linked' }, cookie);
		const bad = await run({ kind: 'error', code: 'E' }, cookie);
		expect(location(ok.response)).toBe('/account?tab=2&social=linked#keys');
		expect(location(bad.response)).toBe('/account?tab=2&error=E#keys');
	});

	test('a second factor in a link flow lands on the link landing with invalid_session, no challenge cookie', async () => {
		const { response } = await run(
			{ kind: 'secondFactor', challenge: 'c' },
			`r2.l.${b64('/a')}.f`,
		);
		expect(location(response)).toBe('/a?error=invalid_session');
		expect(setCookies(response)).toHaveLength(1);
	});

	test('a custom invalidSessionCode applies in a link flow', async () => {
		const { response } = await run(
			{ kind: 'secondFactor', challenge: 'c' },
			`r2.l.${b64('/a')}.f`,
			{ invalidSessionCode: 'bad' },
		);
		expect(location(response)).toBe('/a?error=bad');
	});

	test('the cookie of a link with no next is r2.l.Lw.<flow>', async () => {
		const { social } = setup(undefined, {
			linkStart: async () => ({ url: 'https://idp.test/x', flow: 'flow 1' }),
		});
		const response = await social.link(args('/auth/google/link', 'google'));
		expect(setCookies(response)).toEqual([
			'social_flow=r2.l.Lw.flow%201; Max-Age=600; Path=/auth; HttpOnly; SameSite=Lax',
		]);
	});
});
