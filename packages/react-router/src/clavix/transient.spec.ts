import { describe, expect, test } from 'bun:test';
import { get, INTERNAL, setup, signIn } from '../../test/clavix/setup';
import { API } from '../../test/oidc/fake-issuer';
import { OidcError } from '../oidc';

/** A signed-in visitor, and a switch that makes the provider's token endpoint answer 503. */
async function withOutage(expiresIn = 0) {
	const down = { token: false };
	let fetcher: (url: string, init?: RequestInit) => Promise<Response>;
	const app = setup(
		{ expiresIn },
		{
			fetch: async (url, init) => {
				const body = String(init?.body ?? '');
				if (down.token && body.includes('grant_type=refresh_token')) {
					return new Response('down', { status: 503 });
				}
				return fetcher(url, init);
			},
		},
	);
	fetcher = async (url, init) =>
		url.startsWith(INTERNAL) && app.api.status
			? new Response('no', { status: app.api.status })
			: app.issuer.fetcher(url.replace(INTERNAL, API), init);
	const { cookie } = await signIn(app);
	const request = (path = '/orders') => get(path, { headers: { cookie } });
	return { ...app, down, request };
}

const failureOf = async (promise: Promise<unknown>) =>
	promise.then(
		() => {
			throw new Error('expected a rejection');
		},
		(error: unknown) => error,
	);

describe('clavixRoutes while the provider is down', () => {
	test('a call on an ended token throws the transient error, not SessionExpired', async () => {
		const { clavix, down, request } = await withOutage();
		down.token = true;
		const error = await failureOf(clavix.sendOf(request())(clavix.apiUrl()));
		expect(error).toBeInstanceOf(OidcError);
		expect((error as OidcError).transient).toBe(true);
	});

	test('a 401 whose forced refresh cannot be made throws the transient error', async () => {
		const { clavix, api, down, request } = await withOutage(3600);
		down.token = true;
		api.status = 401;
		const error = await failureOf(clavix.sendOf(request())(clavix.apiUrl()));
		expect(error).toBeInstanceOf(OidcError);
		expect((error as OidcError).transient).toBe(true);
	});

	test('the sign-in page says the service is down and keeps the cookie', async () => {
		const { clavix, down, request } = await withOutage();
		down.token = true;
		const page = await clavix.landing(request('/sign-in?next=%2Forders'));
		expect(page.notice).toEqual({ kind: 'down', reference: null });
		expect(page.headers.getSetCookie()).toEqual([]);
		expect(page.next).toBe('/orders');
	});

	test('refreshFlightMs reaches the relying party', async () => {
		const { clavix, issuer } = setup(
			{ expiresIn: 3600 },
			{ refreshFlightMs: 0 },
		);
		const { cookie } = await signIn({ clavix, issuer } as ReturnType<
			typeof setup
		>);
		const user = await clavix.userOf(get('/', { headers: { cookie } }));
		const oidc = await clavix.oidc();
		if (!user) throw new Error('expected a user');
		await oidc.refresh(user, { force: true });
		await Bun.sleep(5);
		await oidc.refresh(user, { force: true });
		const refreshes = issuer.state.tokenCalls.filter(
			(call) => call.grant === 'refresh_token',
		);
		expect(refreshes).toHaveLength(2);
	});
});
