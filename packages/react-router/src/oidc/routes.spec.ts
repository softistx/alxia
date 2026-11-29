import { describe, expect, test } from 'bun:test';
import { data } from 'react-router';
import { OidcError } from './errors';
import { APP, fakeIssuer, ISSUER, signedIn } from './fake-issuer';
import { callbackRoute, signInRoute, signOutRoute } from './routes';

const get = (path: string, init?: RequestInit) =>
	new Request(`${APP}${path}`, init);

describe('signInRoute', () => {
	test('redirects to the issuer and keeps ?next=', async () => {
		const { client } = fakeIssuer();
		const { loader } = signInRoute(client());
		const response = await loader({ request: get('/sign-in?next=/orders') });
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toStartWith(`${ISSUER}/authorize`);
		expect(response.headers.getSetCookie().join(';')).toContain(
			'app_oidc_flow',
		);
	});

	test('the guard runs first and can refuse', async () => {
		const { client } = fakeIssuer();
		const { loader } = signInRoute(client(), {
			guard: () => {
				throw data('wrong host', { status: 404 });
			},
		});
		expect(loader({ request: get('/sign-in') })).rejects.toBeDefined();
	});
});

describe('callbackRoute', () => {
	test('finishes the sign-in with a redirect to next and the token cookie', async () => {
		const issuer = fakeIssuer();
		const oidc = issuer.client();
		const start = await oidc.signIn(get('/sign-in?next=/orders'));
		const target = new URL(start.headers.get('location') as string);
		issuer.state.nonce = target.searchParams.get('nonce') as string;
		const cookie = start.headers
			.getSetCookie()
			.map((line) => line.split(';')[0])
			.join('; ');
		const { loader } = callbackRoute(oidc);
		const response = await loader({
			request: get(
				`/auth/callback?code=c&state=${target.searchParams.get('state')}`,
				{
					headers: { cookie },
				},
			),
		});
		expect(response.headers.get('location')).toBe('/orders');
		expect(response.headers.getSetCookie().join(';')).toContain('app_oidc=');
	});

	test('answers an OidcError with a redirect to the error path and the clearing cookie', async () => {
		const { client } = fakeIssuer();
		const { loader } = callbackRoute(client(), {
			errorPath: '/sign-in/failed',
		});
		const response = await loader({
			request: get('/auth/callback?code=c&state=s'),
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe(
			'/sign-in/failed?sign-in-error=missing-challenge',
		);
		expect(response.headers.getSetCookie().join(';')).toMatch(/Max-Age=0/i);
	});

	test('onError answers instead', async () => {
		const { client } = fakeIssuer();
		const seen: OidcError[] = [];
		const { loader } = callbackRoute(client(), {
			onError: (error) => {
				seen.push(error);
				return new Response(error.code, {
					status: 400,
					headers: error.headers,
				});
			},
		});
		const response = await loader({ request: get('/auth/callback') });
		expect(response.status).toBe(400);
		expect(await response.text()).toBe('missing-challenge');
		expect(seen[0]).toBeInstanceOf(OidcError);
	});

	test('another error is thrown', async () => {
		const { loader } = callbackRoute({
			callback: async () => {
				throw new TypeError('boom');
			},
		});
		expect(loader({ request: get('/auth/callback') })).rejects.toThrow('boom');
	});
});

describe('signOutRoute', () => {
	const post = (cookie: string, headers: Record<string, string> = {}) =>
		get('/sign-out', {
			method: 'POST',
			headers: { cookie, origin: APP, ...headers },
		});

	test('goes to the end_session_endpoint with id_token_hint and the post-logout address when the issuer announces one', async () => {
		const issuer = fakeIssuer({ endSession: true });
		const { oidc, cookie } = await signedIn(issuer);
		const { action } = signOutRoute(oidc);
		const response = await action({ request: post(cookie) });
		const target = new URL(response.headers.get('location') as string);
		expect(`${target.origin}${target.pathname}`).toBe(`${ISSUER}/logout`);
		expect(target.searchParams.get('id_token_hint')).toBeTruthy();
		expect(target.searchParams.get('post_logout_redirect_uri')).toBe(`${APP}/`);
		expect(response.headers.getSetCookie().join(';')).toMatch(/Max-Age=0/i);
	});

	test('ends the local session only without an end_session_endpoint', async () => {
		const issuer = fakeIssuer();
		const { oidc, cookie } = await signedIn(issuer);
		const response = await signOutRoute(oidc).action({ request: post(cookie) });
		expect(response.headers.get('location')).toBe(`${APP}/`);
		expect(response.headers.getSetCookie().join(';')).toMatch(/Max-Age=0/i);
	});

	test('refuses a cross-site POST and never calls logout', async () => {
		let called = false;
		const { action } = signOutRoute({
			logout: async () => {
				called = true;
				return new Response();
			},
		});
		expect(
			action({ request: post('', { origin: 'https://evil.test' }) }),
		).rejects.toBeDefined();
		expect(called).toBe(false);
	});

	test('a GET only redirects', async () => {
		let called = false;
		const { loader } = signOutRoute(
			{
				logout: async () => {
					called = true;
					return new Response();
				},
			},
			{ redirectTo: '/home' },
		);
		const response = await loader({ request: get('/sign-out') });
		expect(response.headers.get('location')).toBe('/home');
		expect(called).toBe(false);
	});
});
