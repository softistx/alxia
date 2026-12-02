// Shared set-up of the clavixRoutes specs: a fake issuer with the API at an internal address.

import { clavixRoutes } from '../../src/clavix/client';
import {
	API,
	APP,
	cookiesOf,
	fakeIssuer,
	ISSUER,
	SESSION_SECRET,
} from '../oidc/fake-issuer';

export const INTERNAL = 'http://api.internal:3000';

export const ENV = {
	CLAVIX_ISSUER: ISSUER,
	CLAVIX_CLIENT_ID: 'app',
	CLAVIX_CLIENT_SECRET: 's3cret',
	CLAVIX_SESSION_SECRET: SESSION_SECRET,
};

/** A fake issuer whose API sits at `INTERNAL` for this server and at `API` for the proofs. */
export function setup(
	over: Parameters<typeof fakeIssuer>[0] = {},
	extra: Partial<Parameters<typeof clavixRoutes>[0]> = {},
) {
	const issuer = fakeIssuer({ dpop: true, endSession: true, ...over });
	const reached: string[] = [];
	/** Set `status` to make the API answer that status without reaching the fake one. */
	const api: {
		status?: number;
		reply?: (url: string) => Response | undefined;
	} = {};
	/** Every call that reached the transport: its URL and its `redirect` option. */
	const seen: { url: string; redirect?: RequestRedirect | undefined }[] = [];
	const clavix = clavixRoutes({
		secure: true,
		api: { publicUrl: API, internalUrl: INTERNAL },
		appOrigin: APP,
		scopes: ['app:api'],
		env: ENV,
		fetch: (url, init) => {
			seen.push({ url, redirect: init?.redirect });
			if (url.startsWith(INTERNAL)) reached.push(url);
			const replied = url.startsWith(INTERNAL) ? api.reply?.(url) : undefined;
			if (replied) return Promise.resolve(replied);
			if (api.status && url.startsWith(INTERNAL)) {
				return Promise.resolve(new Response('down', { status: api.status }));
			}
			return issuer.fetcher(url.replace(INTERNAL, API), init);
		},
		log: { warn: () => {} },
		...extra,
	});
	return { issuer, clavix, reached, api, seen };
}

export const get = (path: string, init?: RequestInit) =>
	new Request(`${APP}${path}`, init);

/** Signs a user in through the routes; the cookie to send back. */
export async function signIn(
	setupResult: ReturnType<typeof setup>,
	next = '/orders',
) {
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
