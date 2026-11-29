export const ISSUER = 'https://id.test';
export const APP = 'https://app.test';
export const API = 'https://api.test';
export const SESSION_SECRET = 'x'.repeat(40);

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

export const initialState = (options: FakeIssuerOptions) => ({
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

export type State = ReturnType<typeof initialState>;
export type Sign = (claims?: Record<string, unknown>) => Promise<string>;
export type Proofs = (
	proof: string | undefined,
) => Promise<Record<string, unknown> | undefined>;
