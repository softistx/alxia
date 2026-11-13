import {
	createLocalJWKSet,
	decodeJwt,
	type JSONWebKeySet,
	type JWTPayload,
	errors as joseErrors,
	jwtVerify,
} from 'jose';
import { OidcError, type OidcErrorCode } from './errors';

/** The fields of the issuer's discovery document the flow reads. */
export interface DiscoveryDocument {
	readonly issuer: string;
	readonly authorization_endpoint: string;
	readonly token_endpoint: string;
	readonly jwks_uri: string;
	readonly end_session_endpoint?: string;
}

/** What the issuer's token endpoint answers. */
export interface TokenResponse {
	readonly access_token: string;
	readonly id_token?: string;
	readonly refresh_token?: string;
	readonly expires_in?: number;
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const DISCOVERY_TTL = 60 * 60 * 1000;
const JWKS_TTL = 10 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

const text = (value: unknown): value is string =>
	typeof value === 'string' && value !== '';

/** Discovery and the issuer's keys, cached; one per relying party. */
export function issuerClient(config: {
	readonly issuer: string;
	readonly fetch: Fetcher;
	readonly now: () => number;
	readonly algorithms: string[];
	readonly clockToleranceSeconds: number;
}) {
	const { issuer, now } = config;
	let discovery: { at: number; value: Promise<DiscoveryDocument> } | undefined;
	let keys: { at: number; value: Promise<JSONWebKeySet> } | undefined;

	async function getJson(url: string, code: OidcErrorCode): Promise<unknown> {
		let response: Response;
		try {
			response = await config.fetch(url, {
				headers: { accept: 'application/json' },
			});
		} catch (cause) {
			throw new OidcError(code, `Could not reach ${url}.`, undefined, {
				cause,
			});
		}
		if (!response.ok) {
			throw new OidcError(code, `${url} answered ${response.status}.`);
		}
		return response.json().catch(() => {
			throw new OidcError(code, `${url} did not answer JSON.`);
		});
	}

	async function loadDiscovery(): Promise<DiscoveryDocument> {
		const url = `${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`;
		const body = await getJson(url, 'discovery-failed');
		if (
			!isRecord(body) ||
			!text(body['authorization_endpoint']) ||
			!text(body['token_endpoint']) ||
			!text(body['jwks_uri'])
		) {
			throw new OidcError(
				'discovery-failed',
				`${url} lacks authorization_endpoint, token_endpoint or jwks_uri.`,
			);
		}
		for (const key of [
			'authorization_endpoint',
			'token_endpoint',
			'jwks_uri',
		]) {
			const endpoint = new URL(String(body[key]));
			const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
				endpoint.hostname,
			);
			if (
				endpoint.protocol !== 'https:' &&
				!(loopback && endpoint.protocol === 'http:')
			) {
				throw new OidcError(
					'discovery-failed',
					`${url} gives a ${key} that is not https.`,
				);
			}
		}
		if (body['issuer'] !== issuer) {
			throw new OidcError(
				'issuer-mismatch',
				`${url} names the issuer ${JSON.stringify(body['issuer'])}, not ${JSON.stringify(issuer)}.`,
			);
		}
		return body as unknown as DiscoveryDocument;
	}

	const discover = (): Promise<DiscoveryDocument> => {
		if (!discovery || now() - discovery.at > DISCOVERY_TTL) {
			const value = loadDiscovery();
			const entry = { at: now(), value };
			discovery = entry;
			value.catch(() => {
				if (discovery === entry) discovery = undefined;
			});
		}
		return discovery.value;
	};

	async function jwks(force: boolean): Promise<JSONWebKeySet> {
		if (force || !keys || now() - keys.at > JWKS_TTL) {
			const value = discover().then(
				async (document) =>
					(await getJson(
						document.jwks_uri,
						'invalid-id-token',
					)) as JSONWebKeySet,
			);
			const entry = { at: now(), value };
			keys = entry;
			value.catch(() => {
				if (keys === entry) keys = undefined;
			});
		}
		return keys.value;
	}

	/**
	 * Verify an id token: signature against the issuer's keys (refetched once
	 * when the `kid` is unknown), `iss`, `aud` (and `azp` when several), `exp`.
	 * `nonce` is checked when given (the code exchange, not a refresh).
	 */
	async function verifyIdToken(
		idToken: string,
		clientId: string,
		nonce?: string,
	): Promise<JWTPayload> {
		const document = await discover();
		const check = async (force: boolean) =>
			jwtVerify(idToken, createLocalJWKSet(await jwks(force)), {
				issuer: document.issuer,
				audience: clientId,
				algorithms: config.algorithms,
				clockTolerance: config.clockToleranceSeconds,
				currentDate: new Date(now()),
				requiredClaims: ['exp', 'iat', 'sub'],
			});
		let payload: JWTPayload;
		try {
			try {
				({ payload } = await check(false));
			} catch (error) {
				if (!(error instanceof joseErrors.JWKSNoMatchingKey)) throw error;
				({ payload } = await check(true));
			}
		} catch (cause) {
			if (cause instanceof OidcError) throw cause;
			throw new OidcError(
				'invalid-id-token',
				`The id token was refused: ${cause instanceof Error ? cause.message : String(cause)}`,
				undefined,
				{ cause },
			);
		}
		if (
			Array.isArray(payload.aud) &&
			payload.aud.length > 1 &&
			payload['azp'] !== clientId
		) {
			throw new OidcError(
				'invalid-id-token',
				'The id token has several audiences and its azp is not this client.',
			);
		}
		if (nonce !== undefined && payload['nonce'] !== nonce) {
			throw new OidcError(
				'nonce-mismatch',
				'The id token nonce is not the one this sign-in sent.',
			);
		}
		return payload;
	}

	return { discover, verifyIdToken };
}

/** POST to the token endpoint; `error` and `description` come from the issuer. */
export async function tokenRequest(
	fetcher: Fetcher,
	endpoint: string,
	client: { readonly id: string; readonly secret?: string | undefined },
	params: Record<string, string>,
	code: OidcErrorCode,
): Promise<TokenResponse> {
	const body = new URLSearchParams(params);
	const headers: Record<string, string> = {
		'content-type': 'application/x-www-form-urlencoded',
		accept: 'application/json',
	};
	if (client.secret === undefined) {
		body.set('client_id', client.id);
	} else {
		// client_secret_basic: both parts form-urlencoded first (RFC 6749 2.3.1).
		const pair = `${encodeURIComponent(client.id)}:${encodeURIComponent(client.secret)}`;
		headers['authorization'] = `Basic ${btoa(pair)}`;
	}
	let response: Response;
	try {
		response = await fetcher(endpoint, { method: 'POST', headers, body });
	} catch (cause) {
		throw new OidcError(
			code,
			'The token endpoint could not be reached.',
			undefined,
			{
				cause,
			},
		);
	}
	const answer: unknown = await response.json().catch(() => null);
	if (!response.ok || !isRecord(answer) || !text(answer['access_token'])) {
		const detail = isRecord(answer)
			? [answer['error'], answer['error_description']].filter(text).join(': ')
			: '';
		throw new OidcError(
			code,
			`The token endpoint answered ${response.status}${detail ? ` (${detail})` : ''}.`,
		);
	}
	if (
		answer['token_type'] !== undefined &&
		String(answer['token_type']).toLowerCase() !== 'bearer'
	) {
		throw new OidcError(
			code,
			'The token endpoint did not issue a bearer token.',
		);
	}
	return answer as unknown as TokenResponse;
}

export { decodeJwt };
