import { ClavixMachineError } from './errors';
import { proofMaker } from './proof';
import { failOf, originOf, secretOf } from './settings';
import { retryAfterOf, type Transport, transportOf } from './transport';

/** The scope that opens the machine users API. */
export const CLAVIX_USERS_SCOPE = 'clavix:users';
/** The scope that opens the machine read of a user (`user`). */
export const CLAVIX_USERS_READ_SCOPE = 'clavix:users.read';
/** The `scope` option that adds the read to the writes (not the default, which is `CLAVIX_USERS_SCOPE`). */
export const CLAVIX_MACHINE_SCOPE = `${CLAVIX_USERS_SCOPE} ${CLAVIX_USERS_READ_SCOPE}`;
/** A token is renewed this long before it expires. */
const SKEW_MS = 30_000;

export interface Token {
	readonly value: string;
	/** The scheme to send it under: `Bearer`, or `DPoP` for a bound token. */
	readonly type: 'Bearer' | 'DPoP';
	readonly expiresAt: number;
}

export interface TokenSource {
	/** The cached token, or a new one: concurrent callers share one request. */
	get(): Promise<Token>;
	/** Forgets `token` (the API refused it); another caller's newer one stays. */
	invalidate(token: Token): void;
	/**
	 * One request to the API, signed with the cached token under its own
	 * scheme (`Bearer`, or `DPoP` with a fresh proof bound to the method, the
	 * URL and the token). A 401 forgets the token and asks again once; a
	 * `use_dpop_nonce` challenge is answered once with the server's nonce.
	 * `init.headers` must not carry `authorization` or `dpop`.
	 */
	send(
		url: string,
		init: {
			readonly method: string;
			readonly headers?: Record<string, string>;
			readonly body?: string;
		},
	): Promise<Response>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

const form = (value: string) => encodeURIComponent(value).replace(/%20/g, '+');

export interface TokenSourceOptions {
	/** The issuer's origin, which serves `/token` (https, or http on localhost). */
	readonly origin: string;
	/** The API the token is for: sent as the `resource` of the grant. */
	readonly audience: string;
	readonly clientId: string;
	/** The client's secret. Give this or `clientSecretFile`. */
	readonly clientSecret?: string | undefined;
	/** A file holding the secret, read once and refused when it is group or world readable. */
	readonly clientSecretFile?: string | undefined;
	/** The scopes to ask for, space separated. */
	readonly scope: string;
	/** An existing transport (`dpop` and `fetch` are then ignored). */
	readonly transport?: Transport;
	/** `fetch`, for a spec or a proxy (default the global one). */
	readonly fetch?: typeof fetch;
	/**
	 * Bind the token to a key pair of the process with DPoP proofs (RFC 9449):
	 * the `/token` request carries a proof and `send` signs each request with
	 * its own. Default `false`: a plain Bearer token.
	 */
	readonly dpop?: boolean;
	/** How long one request may take, in milliseconds (default 10000). */
	readonly timeoutMs?: number;
	/** The clock, in milliseconds (default `Date.now`). */
	readonly now?: () => number;
}

/**
 * The client_credentials grant on the issuer's `/token`, for any audience and
 * scope: the token is cached until shortly before it expires, concurrent
 * callers share one request, and `send` calls the API with it.
 */
export function tokenSource(options: TokenSourceOptions): TokenSource {
	const fail = failOf('tokenSource');
	const origin = originOf(options.origin, fail);
	if (options.clientId.trim() === '') fail('clientId is empty');
	if (options.audience.trim() === '') fail('audience is empty');
	const clientSecret = secretOf(options, fail);
	const now = options.now ?? Date.now;
	const transport =
		options.transport ??
		transportOf({
			fetch: options.fetch ?? fetch,
			proofs: options.dpop === true ? proofMaker(now) : undefined,
			timeoutMs: options.timeoutMs ?? 10_000,
		});
	const basic = Buffer.from(
		`${form(options.clientId)}:${form(clientSecret)}`,
	).toString('base64');
	let current: Token | undefined;
	let pending: Promise<Token> | undefined;

	async function request(): Promise<Token> {
		const response = await transport.send(`${origin}/token`, {
			method: 'POST',
			headers: {
				authorization: `Basic ${basic}`,
				'content-type': 'application/x-www-form-urlencoded',
				accept: 'application/json',
			},
			body: new URLSearchParams({
				grant_type: 'client_credentials',
				resource: options.audience,
				scope: options.scope,
			}).toString(),
		});
		const body: unknown = await response.json().catch(() => null);
		if (!response.ok) {
			const code =
				isRecord(body) && typeof body['error'] === 'string'
					? body['error']
					: undefined;
			throw new ClavixMachineError(
				response.status >= 500 ? 'unreachable' : 'token_refused',
				code,
				response.status,
				retryAfterOf(response),
			);
		}
		if (!isRecord(body) || typeof body['access_token'] !== 'string') {
			throw new ClavixMachineError(
				'invalid_response',
				undefined,
				response.status,
			);
		}
		const type = body['token_type'] === 'DPoP' ? 'DPoP' : 'Bearer';
		const seconds =
			typeof body['expires_in'] === 'number' && body['expires_in'] > 0
				? body['expires_in']
				: 60;
		return {
			value: body['access_token'],
			type,
			// The skew is at most half the lifetime: a short token is not born expired.
			expiresAt:
				now() + seconds * 1000 - Math.min(SKEW_MS, (seconds * 1000) / 2),
		};
	}

	const source: TokenSource = {
		get() {
			if (current !== undefined && current.expiresAt > now()) {
				return Promise.resolve(current);
			}
			pending ??= request()
				.then((token) => {
					current = token;
					return token;
				})
				.finally(() => {
					pending = undefined;
				});
			return pending;
		},
		invalidate(token) {
			if (current === token) current = undefined;
		},
		async send(url, init) {
			for (let retry = true; ; retry = false) {
				const token = await source.get();
				const response = await transport.send(
					url,
					{
						method: init.method,
						headers: {
							...init.headers,
							authorization: `${token.type} ${token.value}`,
						},
						body: init.body ?? '',
					},
					token.value,
				);
				if (response.status !== 401 || !retry) return response;
				source.invalidate(token);
			}
		},
	};
	return source;
}
