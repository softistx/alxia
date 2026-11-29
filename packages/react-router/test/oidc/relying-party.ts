import {
	APP,
	cookiesOf as cookieHeader,
	type FakeIssuerOptions,
	fakeIssuer,
} from './fake-issuer';

export type Issuer = ReturnType<typeof fakeIssuer>;

/** The shared fake, with the end-session endpoint these specs expect. */
export const open = (options: FakeIssuerOptions = {}) =>
	fakeIssuer({ endSession: true, ...options });

export const relyingParty = (
	issuer: Issuer,
	extra: Record<string, unknown> = {},
) =>
	issuer.client({
		clientSecret: 's3cret/+',
		postLogoutRedirectUri: `${APP}/bye`,
		...extra,
	});

/** A client whose fetcher is `fetch` (which usually wraps `issuer.fetcher`). */
export const viaFetch = (
	issuer: Issuer,
	fetch: (url: string, init?: RequestInit) => Promise<Response>,
	extra: Record<string, unknown> = {},
) => relyingParty(issuer, { fetch, ...extra });

/** Starts a sign-in and returns what the browser would send back to the callback. */
export async function startSignIn(
	oidc: ReturnType<typeof relyingParty>,
	issuer: Issuer,
	next = '/orders?page=2',
) {
	const start = await oidc.signIn(
		new Request(`${APP}/sign-in?next=${encodeURIComponent(next)}`),
	);
	const target = new URL(start.headers.get('location') as string);
	issuer.state.nonce = target.searchParams.get('nonce') as string;
	return { start, target, challenge: cookieHeader(start) };
}

export const callbackRequest = (query: string, cookie: string) =>
	new Request(`${APP}/auth/callback?${query}`, { headers: { cookie } });

export async function signedIn(over: FakeIssuerOptions = {}, extra = {}) {
	const issuer = open(over);
	const oidc = relyingParty(issuer, extra);
	const { target, challenge } = await startSignIn(oidc, issuer);
	const state = target.searchParams.get('state');
	const done = await oidc.callback(
		callbackRequest(`code=abc&state=${state}`, challenge),
	);
	return { issuer, oidc, done, cookie: cookieHeader(done) };
}

export const thrown = async (promise: Promise<unknown>): Promise<unknown> =>
	promise.then(
		() => {
			throw new Error('expected a rejection');
		},
		(error: unknown) => error,
	);
