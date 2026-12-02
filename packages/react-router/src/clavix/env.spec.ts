import { describe, expect, test } from 'bun:test';
import { ENV, get, INTERNAL, setup, signIn } from '../../test/clavix/setup';
import { API, APP, cookiesOf, ISSUER } from '../../test/oidc/fake-issuer';
import { OidcEnvError } from '../oidc';
import { clavixRoutes } from './client';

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
