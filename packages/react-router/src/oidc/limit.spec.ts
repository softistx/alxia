import { describe, expect, test } from 'bun:test';
import { RouterContextProvider } from 'react-router';
import { APP, cookiesOf, fakeIssuer } from '../../test/oidc/fake-issuer';
import { contextAt, counter } from '../../test/oidc/limit';
import { alxiaContext, alxiaOf } from '../context';
import { visitorIp } from './address';
import { OidcError, ownError } from './errors';
import type { SignInLimit } from './limit';
import { callbackRoute, signInRoute } from './routes';

const IP = '203.0.113.7';

const get = (path: string, headers?: Record<string, string>) =>
	new Request(`${APP}${path}`, headers ? { headers } : {});

/** An issuer and clients of it that count every call they make, discovery included. */
function counted() {
	const issuer = fakeIssuer();
	const fetched: string[] = [];
	const client = () =>
		issuer.client({
			par: 'always',
			fetch: (url: string, init?: RequestInit) => {
				fetched.push(url);
				return issuer.fetcher(url, init);
			},
		});
	return { issuer, client, fetched };
}

/** A sign-in started without a limit: the callback request the issuer sends the browser to. */
async function started(headers: Record<string, string> = {}) {
	const world = counted();
	const start = await world.client().signIn(get('/sign-in?next=/orders'));
	const pushed = world.issuer.state.pushed.at(-1) as URLSearchParams;
	world.issuer.state.nonce = pushed.get('nonce') as string;
	const callback = () =>
		get(`/auth/callback?code=c&state=${pushed.get('state')}`, {
			cookie: cookiesOf(start),
			...headers,
		});
	world.fetched.length = 0;
	return { ...world, callback };
}

const refusing = (retryAfterSeconds?: number): SignInLimit => ({
	check: () => ({ allowed: false, retryAfterSeconds }),
});

const unread = {
	get: () => {
		throw new Error('context was read');
	},
} as unknown as RouterContextProvider;

describe('no limit', () => {
	test('neither route needs a context, and one given is never read', async () => {
		const world = await started();
		const start = signInRoute(world.client());
		expect((await start.loader({ request: get('/sign-in') })).status).toBe(302);
		expect(
			(await start.loader({ request: get('/sign-in'), context: unread }))
				.status,
		).toBe(302);
		const callback = callbackRoute(world.client());
		const done = await callback.loader({
			request: world.callback(),
			context: unread,
		});
		expect(done.headers.get('location')).toBe('/orders');
		const again = await callback.loader({ request: world.callback() });
		expect(again.headers.get('location')).toBe('/orders');
	});
});

describe('a limited start', () => {
	test('is a 429 with Retry-After: no call to the provider, no flow cookie', async () => {
		const world = counted();
		const { loader } = signInRoute(world.client(), { limit: refusing(30) });
		const response = await loader({
			request: get('/sign-in'),
			context: contextAt(IP),
		});
		expect(response.status).toBe(429);
		expect(response.headers.get('retry-after')).toBe('30');
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.get('location')).toBeNull();
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(world.fetched).toEqual([]);
	});

	test('onLimited answers instead, with the transient rate-limited error', async () => {
		const world = counted();
		const seen: OidcError[] = [];
		const { loader } = signInRoute(world.client(), {
			limit: refusing(1.2),
			onLimited: (error) => {
				seen.push(error);
				return new Response('wait', { status: 418, headers: error.headers });
			},
		});
		const response = await loader({
			request: get('/sign-in'),
			context: contextAt(IP),
		});
		expect(response.status).toBe(418);
		expect(response.headers.get('retry-after')).toBe('2');
		expect(seen).toHaveLength(1);
		expect(seen[0]).toBeInstanceOf(OidcError);
		expect(seen[0]).toMatchObject({
			code: 'rate-limited',
			transient: true,
			retryAfterSeconds: 2,
		});
		expect(world.fetched).toEqual([]);
	});

	test('a prefetch is refused as before and is not counted', async () => {
		const world = counted();
		const { limit, visits } = counter(1);
		const { loader } = signInRoute(world.client(), { limit });
		const prefetch = await loader({
			request: get('/sign-in', { 'sec-purpose': 'prefetch' }),
			context: contextAt(IP),
		});
		expect(prefetch.status).toBe(503);
		expect(visits).toEqual([]);
		const click = await loader({
			request: get('/sign-in'),
			context: contextAt(IP),
		});
		expect(click.status).toBe(302);
		expect(visits).toEqual([{ ip: IP, step: 'start' }]);
	});

	test('the guard runs before the limit', async () => {
		const world = counted();
		const { limit, visits } = counter(1);
		const { loader } = signInRoute(world.client(), {
			limit,
			guard: () => {
				throw new Response(null, { status: 404 });
			},
		});
		await expect(
			loader({ request: get('/sign-in'), context: contextAt(IP) }),
		).rejects.toBeInstanceOf(Response);
		expect(visits).toEqual([]);
	});
});

describe('a limited callback', () => {
	test('calls nobody and keeps the challenge, so the same request succeeds later', async () => {
		const world = await started();
		const { limit, reset } = counter(0);
		let allow = false;
		const { loader } = callbackRoute(world.client(), {
			errorPath: '/sign-in',
			limit: {
				check: (visit) => (allow ? { allowed: true } : limit.check(visit)),
			},
		});
		const request = world.callback();
		const refused = await loader({ request, context: contextAt(IP) });
		expect(refused.status).toBe(302);
		expect(refused.headers.get('location')).toBe(
			'/sign-in?sign-in-error=rate-limited',
		);
		expect(refused.headers.get('retry-after')).toBe('30');
		expect(refused.headers.getSetCookie()).toEqual([]);
		expect(world.fetched).toEqual([]);
		reset();
		allow = true;
		const done = await loader({ request, context: contextAt(IP) });
		expect(done.headers.get('location')).toBe('/orders');
		expect(done.headers.getSetCookie().join(';')).toContain('app_oidc=');
	});

	test('goes to onError like any refusal', async () => {
		const world = await started();
		const seen: OidcError[] = [];
		const { loader } = callbackRoute(world.client(), {
			limit: refusing(9),
			onError: (error) => {
				seen.push(error);
				return new Response(error.code, { status: 429 });
			},
		});
		const response = await loader({
			request: world.callback(),
			context: contextAt(IP),
		});
		expect(response.status).toBe(429);
		expect(seen[0]).toMatchObject({
			code: 'rate-limited',
			transient: true,
			retryAfterSeconds: 9,
		});
		expect(seen[0]?.headers.getSetCookie()).toEqual([]);
		expect(world.fetched).toEqual([]);
	});
});

describe('abuse', () => {
	test('a replayed callback reaches the token endpoint at most N times, whatever headers it forges', async () => {
		const world = await started();
		const { limit, visits } = counter(3);
		const { loader } = callbackRoute(world.client(), { limit });
		for (let attempt = 0; attempt < 30; attempt += 1) {
			const request = world.callback();
			const forged = `198.51.100.${attempt}`;
			request.headers.set('x-forwarded-for', forged);
			request.headers.set('x-real-ip', forged);
			request.headers.set('forwarded', `for=${forged}`);
			request.headers.set('cf-connecting-ip', forged);
			await loader({ request, context: contextAt(IP) });
		}
		expect(world.issuer.state.tokenCalls).toHaveLength(3);
		expect([...new Set(visits.map((visit) => visit.ip))]).toEqual([IP]);
		const other = await loader({
			request: world.callback(),
			context: contextAt('192.0.2.1'),
		});
		expect(other.headers.get('location')).toBe('/orders');
		expect(world.issuer.state.tokenCalls).toHaveLength(4);
	});

	test('a repeated start reaches PAR at most N times, and leaves the callback its own count', async () => {
		const world = counted();
		const { limit, visits } = counter(2);
		const { loader } = signInRoute(world.client(), { limit });
		for (let attempt = 0; attempt < 10; attempt += 1) {
			await loader({ request: get('/sign-in'), context: contextAt(IP) });
		}
		expect(world.issuer.state.pushed).toHaveLength(2);
		const mine = await world.client().signIn(get('/sign-in?next=/orders'));
		const pushed = world.issuer.state.pushed.at(-1) as URLSearchParams;
		world.issuer.state.nonce = pushed.get('nonce') as string;
		const done = await callbackRoute(world.client(), { limit }).loader({
			request: get(`/auth/callback?code=c&state=${pushed.get('state')}`, {
				cookie: cookiesOf(mine),
			}),
			context: contextAt(IP),
		});
		expect(done.headers.get('location')).toBe('/orders');
		expect(visits.at(-1)).toEqual({ ip: IP, step: 'callback' });
	});

	test('a port that throws propagates and nobody is called', async () => {
		const world = await started();
		const limit: SignInLimit = {
			check: async () => {
				throw new Error('the store is down');
			},
		};
		const context = contextAt(IP);
		await expect(
			signInRoute(world.client(), { limit }).loader({
				request: get('/sign-in'),
				context,
			}),
		).rejects.toThrow('the store is down');
		await expect(
			callbackRoute(world.client(), {
				limit,
				onError: () => new Response('swallowed'),
			}).loader({ request: world.callback(), context }),
		).rejects.toThrow('the store is down');
		expect(world.fetched).toEqual([]);
	});

	test('a verdict whose allowed is not true is refused', async () => {
		const world = counted();
		const { loader } = signInRoute(world.client(), {
			limit: { check: () => ({ allowed: 'no' }) as never },
		});
		const response = await loader({
			request: get('/sign-in'),
			context: contextAt(IP),
		});
		expect(response.status).toBe(429);
		expect(world.fetched).toEqual([]);
	});
});

describe('the visitor’s address', () => {
	test('a limit without the loader’s context throws, and nobody is called', async () => {
		const world = await started();
		const { limit } = counter(5);
		await expect(
			signInRoute(world.client(), { limit }).loader({
				request: get('/sign-in'),
			}),
		).rejects.toThrow('whole args');
		await expect(
			callbackRoute(world.client(), { limit }).loader({
				request: world.callback(),
			}),
		).rejects.toThrow('whole args');
		expect(world.fetched).toEqual([]);
	});

	test('a context no alxia server filled throws as alxiaOf does', async () => {
		const world = counted();
		const { limit, visits } = counter(5);
		await expect(
			signInRoute(world.client(), { limit }).loader({
				request: get('/sign-in'),
				context: new RouterContextProvider(),
			}),
		).rejects.toThrow('no alxia context');
		expect(visits).toEqual([]);
		expect(world.fetched).toEqual([]);
	});

	test('is what alxiaOf(context).ip says, an empty one read as unknown', () => {
		for (const ip of [IP, '2001:db8::1', undefined, '']) {
			const context = contextAt(ip);
			expect(visitorIp(context)).toBe(alxiaOf(context).ip || undefined);
		}
		const context = new RouterContextProvider();
		context.set(alxiaContext, { ip: IP });
		expect(visitorIp(context)).toBe(IP);
	});
});

describe('Retry-After', () => {
	for (const [seconds, header] of [
		[undefined, null],
		[0, null],
		[-5, null],
		[Number.NaN, null],
		[Number.POSITIVE_INFINITY, null],
		[1e300, null],
		['30' as unknown as number, null],
		[0.2, '1'],
		[1.5, '2'],
		[60, '60'],
	] as const) {
		test(`${String(seconds)} gives ${header}`, async () => {
			const world = counted();
			const { loader } = signInRoute(world.client(), {
				limit: refusing(seconds),
			});
			const response = await loader({
				request: get('/sign-in'),
				context: contextAt(IP),
			});
			expect(response.status).toBe(429);
			expect(response.headers.get('retry-after')).toBe(header);
		});
	}

	test('a copy of a shared error keeps it', () => {
		const error = new OidcError('rate-limited', 'wait', new Headers(), {
			transient: true,
			retryAfterSeconds: 7,
		});
		expect(ownError(error)).toMatchObject({
			code: 'rate-limited',
			transient: true,
			retryAfterSeconds: 7,
		});
	});
});

describe('what a callback counts', () => {
	for (const [name, forged] of [
		['no cookie', () => get('/auth/callback?code=c&state=s')],
		[
			'a wrong state',
			(real: Request) =>
				get('/auth/callback?code=c&state=wrong', {
					cookie: real.headers.get('cookie') as string,
				}),
		],
		[
			'the issuer’s error= answer',
			(real: Request) => {
				const url = new URL(real.url);
				url.searchParams.delete('code');
				url.searchParams.set('error', 'access_denied');
				return new Request(url, { headers: real.headers });
			},
		],
	] as const) {
		test(`callbacks with ${name} spend nothing: the real one still succeeds`, async () => {
			const world = await started();
			const { limit, visits } = counter(1);
			const { loader } = callbackRoute(world.client(), { limit });
			for (let attempt = 0; attempt < 5; attempt += 1) {
				await loader({
					request: forged(world.callback()),
					context: contextAt(IP),
				});
			}
			expect(visits).toEqual([]);
			expect(world.issuer.state.tokenCalls).toEqual([]);
			const done = await loader({
				request: world.callback(),
				context: contextAt(IP),
			});
			expect(done.headers.get('location')).toBe('/orders');
			expect(visits).toEqual([{ ip: IP, step: 'callback' }]);
		});
	}

	test('a replay of a real callback is counted, and the refused one calls nobody', async () => {
		const world = await started();
		const { limit, visits } = counter(1);
		const { loader } = callbackRoute(world.client(), { limit });
		await loader({ request: world.callback(), context: contextAt(IP) });
		world.fetched.length = 0;
		const replay = await loader({
			request: world.callback(),
			context: contextAt(IP),
		});
		expect(replay.headers.get('location')).toBe('/?sign-in-error=rate-limited');
		expect(replay.headers.getSetCookie()).toEqual([]);
		expect(visits).toHaveLength(2);
		expect(world.fetched).toEqual([]);
	});

	test('a refused step-up keeps its next and its cookie', async () => {
		const world = counted();
		const start = await world
			.client()
			.signIn(get('/sign-in?next=/security'), { acrValues: ['urn:x:mfa'] });
		const pushed = world.issuer.state.pushed.at(-1) as URLSearchParams;
		const seen: OidcError[] = [];
		const { loader } = callbackRoute(world.client(), {
			limit: refusing(5),
			onError: (error) => {
				seen.push(error);
				return new Response(null, { status: 429 });
			},
		});
		world.fetched.length = 0;
		await loader({
			request: get(`/auth/callback?code=c&state=${pushed.get('state')}`, {
				cookie: cookiesOf(start),
			}),
			context: contextAt(IP),
		});
		expect(seen[0]).toMatchObject({ code: 'rate-limited', next: '/security' });
		expect(seen[0]?.headers.getSetCookie()).toEqual([]);
		expect(world.fetched).toEqual([]);
	});

	test('what the check throws is not turned into a refusal, an OidcError included', async () => {
		const world = await started();
		const thrown = new OidcError(
			'rate-limited',
			'the app’s own',
			new Headers(),
		);
		const { loader } = callbackRoute(world.client(), {
			limit: {
				check: () => {
					throw thrown;
				},
			},
			onError: () => new Response('swallowed'),
		});
		await expect(
			loader({ request: world.callback(), context: contextAt(IP) }),
		).rejects.toBe(thrown);
		expect(world.fetched).toEqual([]);
	});

	test('a wrapper of the client that forwards both arguments is limited', async () => {
		const world = await started();
		const client = world.client();
		const { loader } = callbackRoute(
			{ callback: (request, options) => client.callback(request, options) },
			{ limit: refusing(5) },
		);
		const refused = await loader({
			request: world.callback(),
			context: contextAt(IP),
		});
		expect(refused.headers.get('location')).toBe(
			'/?sign-in-error=rate-limited',
		);
		expect(world.fetched).toEqual([]);
	});

	test('a wrapper that drops the second argument fails loudly instead of running unlimited', async () => {
		const world = await started();
		const client = world.client();
		const { limit, visits } = counter(5);
		const { loader } = callbackRoute(
			{ callback: (request) => client.callback(request) },
			{ limit },
		);
		await expect(
			loader({ request: world.callback(), context: contextAt(IP) }),
		).rejects.toThrow('forward the second argument');
		expect(visits).toEqual([]);
	});
});

describe('a start asked by another site', () => {
	const from = (site: string, mode: string, dest: string) => ({
		'sec-fetch-site': site,
		'sec-fetch-mode': mode,
		'sec-fetch-dest': dest,
	});

	for (const [name, headers] of [
		['a cross-site image', from('cross-site', 'no-cors', 'image')],
		['a cross-site iframe', from('cross-site', 'navigate', 'iframe')],
		['a same-site no-cors request', from('same-site', 'no-cors', 'empty')],
		['a cross-site fetch', from('cross-site', 'cors', 'empty')],
	] as const) {
		test(`${name} is an empty 403, not counted, with no call and no cookie`, async () => {
			const world = counted();
			const { limit, visits } = counter(5);
			const response = await signInRoute(world.client(), { limit }).loader({
				request: get('/sign-in', headers),
				context: contextAt(IP),
			});
			expect(response.status).toBe(403);
			expect(response.headers.get('cache-control')).toBe('no-store');
			expect(response.headers.getSetCookie()).toEqual([]);
			expect(await response.text()).toBe('');
			expect(visits).toEqual([]);
			expect(world.fetched).toEqual([]);
		});
	}

	for (const [name, headers] of [
		['a cross-site navigation', from('cross-site', 'navigate', 'document')],
		['a client-side navigation', from('same-origin', 'cors', 'empty')],
		['a typed address', from('none', 'navigate', 'document')],
		['a browser with no Sec-Fetch headers', {}],
	] as const) {
		test(`${name} passes and is counted once`, async () => {
			const world = counted();
			const { limit, visits } = counter(5);
			const response = await signInRoute(world.client(), { limit }).loader({
				request: get('/sign-in', headers),
				context: contextAt(IP),
			});
			expect(response.status).toBe(302);
			expect(visits).toEqual([{ ip: IP, step: 'start' }]);
		});
	}

	test('without a limit it is answered as before', async () => {
		const world = counted();
		const response = await signInRoute(world.client()).loader({
			request: get('/sign-in', from('cross-site', 'no-cors', 'image')),
		});
		expect(response.status).toBe(302);
	});
});
