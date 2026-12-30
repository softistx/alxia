import {
	calculateJwkThumbprint,
	exportJWK,
	generateKeyPair,
	importJWK,
	type JWK,
	SignJWT,
} from 'jose';
import { randomToken, toBase64Url } from './seal';

/** The signature algorithms of a DPoP key (RFC 9449). */
export type DpopAlgorithm = 'ES256' | 'EdDSA';

/** A DPoP key pair as it is stored with the session: the private JWK and its algorithm. */
export interface DpopKey {
	readonly alg: DpopAlgorithm;
	readonly jwk: JWK;
}

/** What a proof is signed for. */
export interface DpopProofInput {
	/** The HTTP method of the request the proof goes with. */
	readonly method: string;
	/** The request's URL; its query and fragment are dropped (`htu`). */
	readonly url: string | URL;
	/** The access token the proof is bound to (`ath`), for a call to a resource. */
	readonly accessToken?: string | undefined;
	/** The server's last `DPoP-Nonce`. */
	readonly nonce?: string | undefined;
	/** The clock, in ms; `Date.now` by default. */
	readonly now?: (() => number) | undefined;
}

const encoder = new TextEncoder();

/** A fresh DPoP key pair (ES256 by default), the private half as a JWK. */
export async function generateDpopKey(
	alg: DpopAlgorithm = 'ES256',
): Promise<DpopKey> {
	const { privateKey } = await generateKeyPair(alg, { extractable: true });
	return {
		alg,
		jwk: pick(await exportJWK(privateKey), ['kty', 'crv', 'x', 'y', 'd']),
	};
}

/** Only the named members of a JWK that are set. */
const pick = (jwk: JWK, names: readonly (keyof JWK)[]): JWK =>
	Object.fromEntries(
		names.flatMap((name) =>
			jwk[name] === undefined ? [] : [[name, jwk[name]]],
		),
	) as JWK;

const publicOf = (jwk: JWK): JWK => pick(jwk, ['kty', 'crv', 'x', 'y']);

/** The RFC 7638 thumbprint of the key's public half (the `jkt` a server binds a token to). */
export const dpopThumbprint = (key: DpopKey): Promise<string> =>
	calculateJwkThumbprint(publicOf(key.jwk), 'sha256');

/** The URL a proof names: no query, no fragment. */
export function dpopTarget(url: string | URL): string {
	const target = new URL(url);
	target.search = '';
	target.hash = '';
	return target.toString();
}

/**
 * A DPoP proof (RFC 9449 section 4): a JWT of type `dpop+jwt` carrying the
 * key's public half, signed for one method and URL, with `ath` when it goes
 * with an access token and `nonce` when the server asked for one.
 */
export async function signDpopProof(
	key: DpopKey,
	input: DpopProofInput,
): Promise<string> {
	const signer = await importJWK(key.jwk, key.alg);
	const iat = Math.floor((input.now ?? Date.now)() / 1000);
	const ath =
		input.accessToken === undefined
			? undefined
			: toBase64Url(
					new Uint8Array(
						await crypto.subtle.digest(
							'SHA-256',
							encoder.encode(input.accessToken),
						),
					),
				);
	return new SignJWT({
		htm: input.method.toUpperCase(),
		htu: dpopTarget(input.url),
		jti: randomToken(16),
		iat,
		...(input.nonce !== undefined && { nonce: input.nonce }),
		...(ath !== undefined && { ath }),
	})
		.setProtectedHeader({
			typ: 'dpop+jwt',
			alg: key.alg,
			jwk: publicOf(key.jwk),
		})
		.sign(signer);
}

/** The last `DPoP-Nonce` each server sent, by origin (RFC 9449 section 8: a nonce belongs to one server). */
export interface NonceMemory {
	get(url: string | URL): string | undefined;
	set(url: string | URL, nonce: string): void;
}

export function nonceMemory(): NonceMemory {
	const nonces = new Map<string, string>();
	return {
		get: (url) => nonces.get(new URL(url).origin),
		set: (url, nonce) => void nonces.set(new URL(url).origin, nonce),
	};
}

/** Whether a response asks for a (new) nonce: 400 `use_dpop_nonce` at an endpoint, 401 `WWW-Authenticate` at a resource. */
export async function wantsNonce(response: Response): Promise<boolean> {
	if (!response.headers.get('dpop-nonce')) return false;
	if (response.status === 401) {
		return /use_dpop_nonce/.test(
			response.headers.get('www-authenticate') ?? '',
		);
	}
	if (response.status !== 400) return false;
	const body: unknown = await response
		.clone()
		.json()
		.catch(() => null);
	return (
		typeof body === 'object' &&
		body !== null &&
		(body as Record<string, unknown>)['error'] === 'use_dpop_nonce'
	);
}

/**
 * The DPoP side of a signed-in user: signs proofs for calls to a resource with
 * the session's key, bound to its access token.
 */
export interface DpopBinding {
	/** The key's thumbprint (`jkt`). */
	readonly thumbprint: string;
	/** A proof for one call (`htm`, `htu`, `ath`), with the nonce the server last sent unless one is given. */
	proof(input: {
		readonly method: string;
		readonly url: string | URL;
		readonly nonce?: string | undefined;
	}): Promise<string>;
	/** The two headers of a call: `Authorization: DPoP <token>` and `DPoP: <proof>`. */
	headers(input: {
		readonly method: string;
		readonly url: string | URL;
		readonly nonce?: string | undefined;
	}): Promise<{ readonly authorization: string; readonly dpop: string }>;
	/**
	 * `fetch` with both headers set and the nonce retry: on `401` with
	 * `WWW-Authenticate: DPoP error="use_dpop_nonce"` it signs again with the
	 * `DPoP-Nonce` header and retries once. Give a string or bytes as `body`,
	 * since a stream cannot be sent twice.
	 */
	fetch(input: string | URL, init?: RequestInit): Promise<Response>;
}

/** The nonce memory behind each binding, for a caller that sends the request itself. */
const memories = new WeakMap<DpopBinding, NonceMemory>();

/** Keeps the `DPoP-Nonce` of an answer to a call signed with `binding.headers`. */
export function keepNonce(
	binding: DpopBinding,
	url: string | URL,
	nonce: string,
): void {
	memories.get(binding)?.set(url, nonce);
}

export function dpopBinding(config: {
	readonly key: DpopKey;
	readonly thumbprint: string;
	readonly accessToken: string;
	readonly nonces: NonceMemory;
	readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;
	readonly now: () => number;
}): DpopBinding {
	const { key, accessToken, nonces } = config;
	const proof: DpopBinding['proof'] = ({ method, url, nonce }) =>
		signDpopProof(key, {
			method,
			url,
			accessToken,
			nonce: nonce ?? nonces.get(url),
			now: config.now,
		});
	const binding: DpopBinding = {
		thumbprint: config.thumbprint,
		proof,
		async headers(input) {
			return {
				authorization: `DPoP ${accessToken}`,
				dpop: await proof(input),
			};
		},
		async fetch(input, init) {
			const url = String(input);
			const method = init?.method ?? 'GET';
			const send = async (nonce?: string) => {
				const headers = new Headers(init?.headers);
				headers.set('authorization', `DPoP ${accessToken}`);
				headers.set('dpop', await proof({ method, url, nonce }));
				const response = await config.fetch(url, { ...init, headers });
				const sent = response.headers.get('dpop-nonce');
				if (sent) nonces.set(url, sent);
				return response;
			};
			const first = await send();
			if (!(await wantsNonce(first))) return first;
			return send(first.headers.get('dpop-nonce') ?? undefined);
		},
	};
	memories.set(binding, nonces);
	return binding;
}
