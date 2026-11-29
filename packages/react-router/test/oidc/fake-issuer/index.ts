import {
	EmbeddedJWK,
	exportJWK,
	generateKeyPair,
	jwtVerify,
	SignJWT,
} from 'jose';
import { oidcClient } from '../../../src/oidc/client';
import { discovery } from './discovery';
import { parEndpoint } from './par';
import { needNonce, plain, resourceEndpoint } from './resource';
import { revokeEndpoint } from './revoke';
import {
	API,
	APP,
	type FakeIssuerOptions,
	ISSUER,
	type IssuerCall,
	initialState,
	type Proofs,
	SESSION_SECRET,
	type Sign,
} from './state';
import { tokenEndpoint } from './token';

export {
	API,
	APP,
	type FakeIssuerOptions,
	ISSUER,
	type IssuerCall,
	type ResourceCall,
	SESSION_SECRET,
} from './state';

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };

/** An issuer, its endpoints and an API, answered in process. */
export function fakeIssuer(options: FakeIssuerOptions = {}) {
	const state = initialState(options);
	const sign: Sign = (claims = {}) =>
		new SignJWT({
			iss: ISSUER,
			aud: 'app',
			sub: 'user-1',
			iat: Math.floor(state.clock / 1000),
			exp: Math.floor(state.clock / 1000) + 3600,
			nonce: state.nonce,
			...state.claims,
			...claims,
		})
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.sign(privateKey);
	const proofClaims: Proofs = async (proof) =>
		proof
			? ((
					await jwtVerify(proof, EmbeddedJWK, {
						typ: 'dpop+jwt',
						currentDate: new Date(state.clock),
					})
				).payload as Record<string, unknown>)
			: undefined;
	const resource = resourceEndpoint(state, proofClaims);
	const token = tokenEndpoint(state, sign);
	const par = parEndpoint(state);
	const revoke = revokeEndpoint(state);

	const fetcher = async (input: string, init?: RequestInit) => {
		const { pathname, origin } = new URL(input);
		if (origin === API) return resource(input, init);
		if (pathname === '/.well-known/openid-configuration') {
			return discovery(state);
		}
		if (pathname === '/jwks') return Response.json({ keys: [jwk] });
		const call: IssuerCall = {
			path: pathname,
			headers: plain(new Headers(init?.headers)),
			body: new URLSearchParams(String(init?.body)),
		};
		state.calls.push(call);
		if (
			state.dpopNonce &&
			(await proofClaims(call.headers['dpop']))?.['nonce'] !== state.dpopNonce
		) {
			return needNonce(state.dpopNonce, 400);
		}
		if (pathname === '/par') return par(call);
		if (pathname === '/revoke') return revoke(call);
		if (pathname === '/token') return token(call);
		return new Response('not found', { status: 404 });
	};
	const client = (extra: Record<string, unknown> = {}) =>
		oidcClient({
			issuer: ISSUER,
			clientId: 'app',
			clientSecret: 's3cret',
			redirectUri: `${APP}/auth/callback`,
			secret: SESSION_SECRET,
			name: 'app_oidc',
			secure: true,
			postLogoutRedirectUri: `${APP}/`,
			fetch: fetcher,
			now: () => state.clock,
			...(options.dpop && { dpop: {} }),
			...extra,
		});
	return { state, fetcher, client, sign };
}

/** The `Set-Cookie` lines a browser keeps, as a `Cookie` header. */
export const cookiesOf = (response: Response | Headers) =>
	(response instanceof Response ? response.headers : response)
		.getSetCookie()
		.filter((line) => !/Max-Age=0/.test(line))
		.map((line) => line.split(';')[0])
		.join('; ');

/** Signs a user in through `signIn` and `callback`; the session cookie to send back. */
export async function signedIn(
	issuer: ReturnType<typeof fakeIssuer>,
	extra: Record<string, unknown> = {},
) {
	const oidc = issuer.client(extra);
	const start = await oidc.signIn(new Request(`${APP}/sign-in`));
	const target = new URL(start.headers.get('location') as string);
	issuer.state.nonce = target.searchParams.get('nonce') as string;
	const done = await oidc.callback(
		new Request(
			`${APP}/auth/callback?code=abc&state=${target.searchParams.get('state')}`,
			{ headers: { cookie: cookiesOf(start) } },
		),
	);
	return { oidc, done, cookie: cookiesOf(done) };
}
