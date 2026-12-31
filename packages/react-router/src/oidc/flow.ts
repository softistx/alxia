import {
	createLocalJWKSet,
	decodeJwt,
	type JSONWebKeySet,
	type JWTPayload,
	errors as joseErrors,
	jwtVerify,
} from 'jose';
import {
	type DpopKey,
	type NonceMemory,
	signDpopProof,
	wantsNonce,
} from './dpop';
import { OidcError, type OidcErrorCode, ownError } from './errors';
import { invalidGrants } from './spent';

/** The fields of the issuer's discovery document the flow reads. */
export interface DiscoveryDocument {
	readonly issuer: string;
	readonly authorization_endpoint: string;
	readonly token_endpoint: string;
	readonly jwks_uri: string;
	readonly end_session_endpoint?: string;
	readonly revocation_endpoint?: string;
	readonly pushed_authorization_request_endpoint?: string;
	readonly require_pushed_authorization_requests?: boolean;
}

/** What the issuer's token endpoint answers. */
export interface TokenResponse {
	readonly access_token: string;
	readonly id_token?: string;
	readonly refresh_token?: string;
	readonly expires_in?: number;
	readonly token_type?: string;
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** Discovery and the keys, read before a call that spends a token, and used to verify its answer. */
export interface PreparedIssuer {
	readonly document: DiscoveryDocument;
	readonly keys: JSONWebKeySet;
}

const DISCOVERY_TTL = 60 * 60 * 1000;
const JWKS_TTL = 10 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

const text = (value: unknown): value is string =>
	typeof value === 'string' && value !== '';

/** A status that says "not now", not "no". */
const isTransient = (status: number): boolean =>
	status >= 500 || status === 408 || status === 429;

// A proxy answers 404 while the issuer restarts behind it.
const NOT_FOUND = 404;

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
				transient: true,
			});
		}
		if (!response.ok) {
			throw new OidcError(
				code,
				`${url} answered ${response.status}.`,
				undefined,
				{
					transient:
						isTransient(response.status) || response.status === NOT_FOUND,
				},
			);
		}
		return response.json().catch(() => {
			throw new OidcError(code, `${url} did not answer JSON.`, undefined, {
				transient: true,
			});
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

	/** The shared read, failing with an error of the caller's own. */
	const owned = <T>(value: Promise<T>): Promise<T> =>
		value.catch((error: unknown) => {
			throw ownError(error);
		});

	const discover = (): Promise<DiscoveryDocument> => {
		if (!discovery || now() - discovery.at > DISCOVERY_TTL) {
			const value = loadDiscovery();
			const entry = { at: now(), value };
			discovery = entry;
			value.catch(() => {
				if (discovery === entry) discovery = undefined;
			});
		}
		return owned(discovery.value);
	};

	async function loadKeys(url: string): Promise<JSONWebKeySet> {
		const body = await getJson(url, 'invalid-id-token');
		if (
			!isRecord(body) ||
			!Array.isArray(body['keys']) ||
			!body['keys'].every(isRecord)
		) {
			throw new OidcError(
				'invalid-id-token',
				`${url} did not answer a key set.`,
				undefined,
				{ transient: true },
			);
		}
		return body as unknown as JSONWebKeySet;
	}

	async function jwks(force: boolean): Promise<JSONWebKeySet> {
		if (force || !keys || now() - keys.at > JWKS_TTL) {
			const value = discover().then(({ jwks_uri }) => loadKeys(jwks_uri));
			const entry = { at: now(), value };
			keys = entry;
			value.catch(() => {
				if (keys === entry) keys = undefined;
			});
		}
		return owned(keys.value);
	}

	const prepare = async (): Promise<PreparedIssuer> => ({
		document: await discover(),
		keys: await jwks(false),
	});

	/**
	 * Verify an id token: signature against the issuer's keys (refetched once
	 * when the `kid` is unknown), `iss`, `aud` (and `azp` when several), `exp`.
	 * `nonce` is checked when given (the code exchange, not a refresh). With
	 * `prepared`, nothing is fetched unless the `kid` is unknown.
	 */
	async function verifyIdToken(
		idToken: string,
		clientId: string,
		nonce?: string,
		prepared?: PreparedIssuer,
	): Promise<JWTPayload> {
		const document = prepared?.document ?? (await discover());
		const check = (keySet: JSONWebKeySet) =>
			jwtVerify(idToken, createLocalJWKSet(keySet), {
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
				({ payload } = await check(prepared?.keys ?? (await jwks(false))));
			} catch (error) {
				if (!(error instanceof joseErrors.JWKSNoMatchingKey)) throw error;
				({ payload } = await check(await jwks(true)));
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

	return { discover, prepare, verifyIdToken };
}

/** What a request to the issuer needs to carry a DPoP proof: the session's key and the nonces seen. */
export interface DpopSigning {
	readonly key: DpopKey;
	readonly nonces: NonceMemory;
	readonly now: () => number;
}

type Client = { readonly id: string; readonly secret?: string | undefined };

/**
 * POST a form to the issuer with the client's authentication (basic for a
 * confidential client, `client_id` in the body for a public one) and, with
 * `dpop`, a DPoP proof; a `use_dpop_nonce` answer is retried once with the
 * nonce the issuer sent, which is remembered for the next call.
 */
async function postForm(
	fetcher: Fetcher,
	endpoint: string,
	client: Client,
	params: Record<string, string>,
	code: OidcErrorCode,
	what: string,
	dpop?: DpopSigning,
	signal?: AbortSignal,
): Promise<{ response: Response; answer: unknown }> {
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
	const send = async (nonce: string | undefined): Promise<Response> => {
		const sent = dpop
			? {
					...headers,
					dpop: await signDpopProof(dpop.key, {
						method: 'POST',
						url: endpoint,
						nonce,
						now: dpop.now,
					}),
				}
			: headers;
		try {
			const response = await fetcher(endpoint, {
				method: 'POST',
				headers: sent,
				body,
				...(signal && { signal }),
			});
			const given = response.headers.get('dpop-nonce');
			if (dpop && given) dpop.nonces.set(endpoint, given);
			return response;
		} catch (cause) {
			throw new OidcError(
				code,
				`The ${what} could not be reached.`,
				undefined,
				{ cause, transient: true },
			);
		}
	};
	let response = await send(dpop?.nonces.get(endpoint));
	if (dpop && (await wantsNonce(response))) {
		await response.body?.cancel().catch(() => undefined);
		response = await send(response.headers.get('dpop-nonce') ?? undefined);
	}
	const answer: unknown = await response.json().catch(() => null);
	return { response, answer };
}

const detailOf = (answer: unknown): string =>
	isRecord(answer)
		? [answer['error'], answer['error_description']].filter(text).join(': ')
		: '';

/** POST to the token endpoint; `error` and `description` come from the issuer. */
export async function tokenRequest(
	fetcher: Fetcher,
	endpoint: string,
	client: Client,
	params: Record<string, string>,
	code: OidcErrorCode,
	dpop?: DpopSigning,
): Promise<TokenResponse> {
	const { response, answer } = await postForm(
		fetcher,
		endpoint,
		client,
		params,
		code,
		'token endpoint',
		dpop,
	);
	if (!response.ok || !isRecord(answer) || !text(answer['access_token'])) {
		const detail = detailOf(answer);
		// An OAuth `error` field is the issuer speaking: a refusal, even as a 404.
		const absent =
			response.status === NOT_FOUND &&
			!(isRecord(answer) && text(answer['error']));
		const failure = new OidcError(
			code,
			`The token endpoint answered ${response.status}${detail ? ` (${detail})` : ''}.`,
			undefined,
			{
				transient:
					absent ||
					isTransient(response.status) ||
					(response.ok && answer === null),
			},
		);
		// Said outright, and finally: the grant presented is spent.
		if (
			!response.ok &&
			!isTransient(response.status) &&
			isRecord(answer) &&
			answer['error'] === 'invalid_grant'
		) {
			invalidGrants.add(failure);
		}
		throw failure;
	}
	const type = String(answer['token_type'] ?? 'bearer').toLowerCase();
	if (type !== 'bearer' && !(dpop && type === 'dpop')) {
		throw new OidcError(
			code,
			'The token endpoint did not issue a bearer token.',
		);
	}
	return answer as unknown as TokenResponse;
}

/**
 * POST one token to the revocation endpoint (RFC 7009), with the client's authentication
 * and the DPoP proof when the tokens are bound. Throws `OidcError('revoke-failed')` on a
 * network error or a non-2xx answer.
 */
export async function revokeRequest(
	fetcher: Fetcher,
	endpoint: string,
	client: Client,
	params: { readonly token: string; readonly token_type_hint: string },
	dpop?: DpopSigning,
	signal?: AbortSignal,
): Promise<void> {
	const { response, answer } = await postForm(
		fetcher,
		endpoint,
		client,
		params,
		'revoke-failed',
		'revocation endpoint',
		dpop,
		signal,
	);
	if (!response.ok) {
		const detail = detailOf(answer);
		throw new OidcError(
			'revoke-failed',
			`The revocation endpoint answered ${response.status}${detail ? ` (${detail})` : ''}.`,
			undefined,
			{ transient: isTransient(response.status) },
		);
	}
}

/** POST the authorization request to the pushed authorization request endpoint (RFC 9126): the `request_uri` to redirect with. */
export async function pushRequest(
	fetcher: Fetcher,
	endpoint: string,
	client: Client,
	params: Record<string, string>,
	dpop?: DpopSigning,
): Promise<string> {
	const { response, answer } = await postForm(
		fetcher,
		endpoint,
		client,
		params,
		'par-failed',
		'pushed authorization request endpoint',
		dpop,
	);
	if (!response.ok || !isRecord(answer) || !text(answer['request_uri'])) {
		const detail = detailOf(answer);
		throw new OidcError(
			'par-failed',
			`The pushed authorization request endpoint answered ${response.status}${detail ? ` (${detail})` : ''}.`,
			undefined,
			{ transient: isTransient(response.status) },
		);
	}
	return answer['request_uri'];
}

export { decodeJwt };
