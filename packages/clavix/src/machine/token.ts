import { ClavixMachineError } from './errors';
import { retryAfterOf, type Transport } from './transport';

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
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

const form = (value: string) => encodeURIComponent(value).replace(/%20/g, '+');

/** The client_credentials grant on the issuer's `/token`, for the machine audience. */
export function tokenSource(options: {
	readonly origin: string;
	readonly audience: string;
	readonly clientId: string;
	readonly clientSecret: string;
	readonly scope: string;
	readonly transport: Transport;
	readonly now: () => number;
}): TokenSource {
	const { transport, now } = options;
	const basic = Buffer.from(
		`${form(options.clientId)}:${form(options.clientSecret)}`,
	).toString('base64');
	let current: Token | undefined;
	let pending: Promise<Token> | undefined;

	async function request(): Promise<Token> {
		const response = await transport.send(`${options.origin}/token`, {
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

	return {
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
	};
}
