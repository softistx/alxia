import {
	EmbeddedJWK,
	exportJWK,
	generateKeyPair,
	jwtVerify,
	SignJWT,
} from 'jose';
import { oidcClient } from './oidc';

export const ISSUER = 'https://id.test';
export const APP = 'https://app.test';
export const API = 'https://api.test';
export const SESSION_SECRET = 'x'.repeat(40);

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };

/** A resource call as the fake API saw it. */
export interface ResourceCall {
	readonly url: string;
	readonly method: string;
	readonly authorization: string | null;
	readonly claims: Record<string, unknown> | undefined;
}

export interface FakeIssuerOptions {
	readonly endSession?: boolean;
	readonly dpop?: boolean;
	/** The API answers `use_dpop_nonce` until a proof carries this nonce. */
	readonly resourceNonce?: string;
	/** The API answers `use_dpop_nonce` with a new nonce every time. */
	readonly neverSatisfied?: boolean;
}

/** An issuer, its token endpoint and an API, answered in process. */
export function fakeIssuer(options: FakeIssuerOptions = {}) {
	const state = {
		clock: 1_800_000_000_000,
		nonce: '',
		issued: 0,
		tokenGrants: [] as string[],
		resource: [] as ResourceCall[],
	};
	const fetcher = async (input: string, init?: RequestInit) => {
		const { pathname, origin } = new URL(input);
		const headers = new Headers(init?.headers);
		if (origin === API) {
			const proof = headers.get('dpop');
			const claims = proof
				? ((await jwtVerify(proof, EmbeddedJWK, { typ: 'dpop+jwt' }))
						.payload as Record<string, unknown>)
				: undefined;
			state.resource.push({
				url: input,
				method: init?.method ?? 'GET',
				authorization: headers.get('authorization'),
				claims,
			});
			if (options.neverSatisfied) {
				return new Response(null, {
					status: 401,
					headers: {
						'WWW-Authenticate': 'DPoP error="use_dpop_nonce"',
						'DPoP-Nonce': `n-${state.resource.length}`,
					},
				});
			}
			if (
				options.resourceNonce &&
				claims?.['nonce'] !== options.resourceNonce
			) {
				return new Response(null, {
					status: 401,
					headers: {
						'WWW-Authenticate': 'DPoP error="use_dpop_nonce"',
						'DPoP-Nonce': options.resourceNonce,
					},
				});
			}
			return Response.json({ ok: true });
		}
		if (pathname === '/.well-known/openid-configuration') {
			return Response.json({
				issuer: ISSUER,
				authorization_endpoint: `${ISSUER}/authorize`,
				token_endpoint: `${ISSUER}/token`,
				jwks_uri: `${ISSUER}/jwks`,
				...(options.endSession && { end_session_endpoint: `${ISSUER}/logout` }),
			});
		}
		if (pathname === '/jwks') return Response.json({ keys: [jwk] });
		if (pathname === '/token') {
			const body = new URLSearchParams(String(init?.body));
			state.tokenGrants.push(String(body.get('grant_type')));
			state.issued++;
			const id = await new SignJWT({
				iss: ISSUER,
				aud: 'app',
				sub: 'user-1',
				iat: Math.floor(state.clock / 1000),
				exp: Math.floor(state.clock / 1000) + 3600,
				nonce: state.nonce,
			})
				.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
				.sign(privateKey);
			return Response.json({
				access_token: `access-${state.issued}`,
				token_type: options.dpop ? 'DPoP' : 'Bearer',
				expires_in: 300,
				refresh_token: `refresh-${state.issued}`,
				id_token: id,
			});
		}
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
	return { state, fetcher, client };
}

const cookiesOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.filter((line) => !/Max-Age=0/.test(line))
		.map((line) => line.split(';')[0])
		.join('; ');

/** Signs a user in through `signIn` and `callback`; the session cookie to send back. */
export async function signedIn(issuer: ReturnType<typeof fakeIssuer>) {
	const oidc = issuer.client();
	const start = await oidc.signIn(new Request(`${APP}/sign-in`));
	const target = new URL(start.headers.get('location') as string);
	issuer.state.nonce = target.searchParams.get('nonce') as string;
	const done = await oidc.callback(
		new Request(
			`${APP}/auth/callback?code=abc&state=${target.searchParams.get('state')}`,
			{ headers: { cookie: cookiesOf(start) } },
		),
	);
	return { oidc, cookie: cookiesOf(done) };
}
