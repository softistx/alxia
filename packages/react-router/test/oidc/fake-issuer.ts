import {
	EmbeddedJWK,
	exportJWK,
	generateKeyPair,
	jwtVerify,
	SignJWT,
} from 'jose';
import { oidcClient } from '../../src/oidc/oidc';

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
	/** The proof's claims, when the call carried one. */
	readonly claims: Record<string, unknown> | undefined;
	readonly headers: Record<string, string>;
}

/** A call to the issuer's token, PAR or revocation endpoint. */
export interface IssuerCall {
	readonly path: string;
	readonly headers: Record<string, string>;
	readonly body: URLSearchParams;
}

/** What a spec sets up front; the same fields live on `issuer.state`, where a spec may change them. */
export interface FakeIssuerOptions {
	readonly endSession?: boolean;
	/** DPoP-bound tokens: the client is built with `dpop: {}` and the issuer sends `token_type: DPoP`. */
	readonly dpop?: boolean;
	/** The token type the issuer sends; `DPoP` with `dpop`, else `Bearer`. */
	readonly tokenType?: string;
	/** The API answers `use_dpop_nonce` until a proof carries this nonce. */
	readonly resourceNonce?: string;
	/** The API answers `use_dpop_nonce` with a new nonce every time. */
	readonly neverSatisfied?: boolean;
	/** The token, PAR and revocation endpoints answer `use_dpop_nonce` until a proof carries this nonce. */
	readonly dpopNonce?: string;
	/** Extra or overriding claims of the id token. */
	readonly claims?: Record<string, unknown>;
	/** `expires_in` of every access token, in seconds. 300 by default. */
	readonly expiresIn?: number;
	/** A refresh sends a new refresh token (default), or the one it got. */
	readonly refreshRotates?: boolean;
	/** A refresh token already used is refused with `invalid_grant`, as a rotating issuer does. */
	readonly refuseReusedRefresh?: boolean;
	readonly refreshFails?: boolean;
	readonly refreshOmitsIdToken?: boolean;
	readonly revocation?: boolean;
	readonly revokeStatus?: number;
	readonly requirePar?: boolean;
	/** Discovery announces a PAR endpoint. True by default. */
	readonly parEndpoint?: boolean;
	readonly parRefuses?: boolean;
}

const plain = (headers: Headers) =>
	Object.fromEntries(headers.entries()) as Record<string, string>;

const needNonce = (nonce: string, status: 400 | 401) =>
	status === 400
		? Response.json(
				{ error: 'use_dpop_nonce' },
				{ status, headers: { 'DPoP-Nonce': nonce } },
			)
		: new Response(null, {
				status,
				headers: {
					'WWW-Authenticate': 'DPoP error="use_dpop_nonce"',
					'DPoP-Nonce': nonce,
				},
			});

const initialState = (options: FakeIssuerOptions) => ({
	clock: 1_800_000_000_000,
	nonce: '',
	issued: 0,
	endSession: false,
	claims: {} as Record<string, unknown>,
	expiresIn: 300,
	refreshRotates: true,
	refuseReusedRefresh: false,
	refreshFails: false,
	refreshOmitsIdToken: false,
	revocation: false,
	revokeStatus: 200,
	requirePar: false,
	parEndpoint: true,
	parRefuses: false,
	dpopNonce: undefined as string | undefined,
	resourceNonce: undefined as string | undefined,
	neverSatisfied: false,
	tokenType: options.dpop ? 'DPoP' : 'Bearer',
	...options,
	/** Every grant type the token endpoint saw, in order. */
	tokenGrants: [] as string[],
	/** The token endpoint's calls. */
	tokenCalls: [] as (IssuerCall & { grant: string; auth: string | null })[],
	/** The token, PAR and revocation calls, in order. */
	calls: [] as IssuerCall[],
	/** The bodies the PAR endpoint accepted. */
	pushed: [] as URLSearchParams[],
	revokeCalls: [] as (IssuerCall & { auth: string | null })[],
	/** The API's calls. */
	resource: [] as ResourceCall[],
});

type State = ReturnType<typeof initialState>;
type Sign = (claims?: Record<string, unknown>) => Promise<string>;
type Proofs = (
	proof: string | undefined,
) => Promise<Record<string, unknown> | undefined>;

/** The API: records the call, asks for a nonce when the state says so. */
const resourceEndpoint =
	(state: State, proofClaims: Proofs) =>
	async (input: string, init: RequestInit | undefined) => {
		const headers = plain(new Headers(init?.headers));
		const claims = await proofClaims(headers['dpop']);
		state.resource.push({
			url: input,
			method: init?.method ?? 'GET',
			authorization: headers['authorization'] ?? null,
			claims,
			headers,
		});
		if (state.neverSatisfied) {
			return needNonce(`n-${state.resource.length}`, 401);
		}
		if (state.resourceNonce && claims?.['nonce'] !== state.resourceNonce) {
			return needNonce(state.resourceNonce, 401);
		}
		return Response.json({ ok: true });
	};

/** The token endpoint: codes and refresh tokens, rotating when the state says so. */
const tokenEndpoint = (state: State, sign: Sign) => {
	const spent = new Set<string>();
	return async (call: IssuerCall) => {
		const grant = String(call.body.get('grant_type'));
		state.tokenGrants.push(grant);
		state.tokenCalls.push({
			...call,
			grant,
			auth: call.headers['authorization'] ?? null,
		});
		const refreshing = grant === 'refresh_token';
		const presented = call.body.get('refresh_token');
		if (refreshing && state.refreshFails) {
			return Response.json({ error: 'invalid_grant' }, { status: 400 });
		}
		if (refreshing && state.refuseReusedRefresh && presented) {
			if (spent.has(presented)) {
				return Response.json({ error: 'invalid_grant' }, { status: 400 });
			}
			spent.add(presented);
		}
		state.issued++;
		return Response.json({
			access_token: `access-${state.issued}`,
			token_type: state.tokenType,
			expires_in: state.expiresIn,
			refresh_token:
				refreshing && !state.refreshRotates
					? presented
					: `refresh-${state.issued}`,
			...(!(refreshing && state.refreshOmitsIdToken) && {
				id_token: await sign(),
			}),
		});
	};
};

/** The pushed authorization request endpoint. */
const parEndpoint = (state: State) => (call: IssuerCall) => {
	if (state.parRefuses) {
		return Response.json({ error: 'invalid_request' }, { status: 400 });
	}
	state.pushed.push(call.body);
	return Response.json(
		{ request_uri: 'urn:par:abc', expires_in: 60 },
		{ status: 201 },
	);
};

/** The revocation endpoint. */
const revokeEndpoint = (state: State) => (call: IssuerCall) => {
	state.revokeCalls.push({
		...call,
		auth: call.headers['authorization'] ?? null,
	});
	return new Response(null, { status: state.revokeStatus });
};

/** The discovery document the state describes. */
const discovery = (state: State) =>
	Response.json({
		issuer: ISSUER,
		authorization_endpoint: `${ISSUER}/authorize`,
		token_endpoint: `${ISSUER}/token`,
		jwks_uri: `${ISSUER}/jwks`,
		...(state.endSession && { end_session_endpoint: `${ISSUER}/logout` }),
		...(state.revocation && { revocation_endpoint: `${ISSUER}/revoke` }),
		...(state.parEndpoint && {
			pushed_authorization_request_endpoint: `${ISSUER}/par`,
		}),
		require_pushed_authorization_requests: state.requirePar,
		dpop_signing_alg_values_supported: ['ES256', 'EdDSA'],
	});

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
