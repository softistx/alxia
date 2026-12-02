import type { DpopNonce } from './nonce';
import type { DpopReplayStore } from './replay-store';

/** The signature algorithms a DPoP proof may use (RFC 9449 section 4.2). */
export type DpopAlgorithm = 'ES256' | 'EdDSA';

export interface DpopOptions {
	/**
	 * The origin clients use to reach the API (`https://api.example.com`), what
	 * a proof's `htu` must start with. Behind a proxy the request's own URL is
	 * the internal one: this is the public one, never read from a header.
	 */
	readonly origin?: string;
	/**
	 * The public base clients call, origin plus path prefix
	 * (`https://example.com/api/v1`), for a proxy that strips the prefix before
	 * the API sees the request: a proof's `htu` must then be this base plus the
	 * path the API receives. Give `origin` or `base`, not both. Never read from
	 * a header; no query, fragment or userinfo.
	 */
	readonly base?: string;
	/** Where the `jti` of accepted proofs are remembered: `redisDpopReplayStore` in production, `memoryDpopReplayStore()` for tests. */
	readonly replay: DpopReplayStore;
	/** Proof algorithms accepted, `['ES256', 'EdDSA']` by default. */
	readonly algorithms?: readonly DpopAlgorithm[];
	/** How old a proof's `iat` may be, in seconds. 60 by default. */
	readonly maxAgeSec?: number;
	/** How far ahead of this server's clock an `iat` may be, in seconds. 5 by default. */
	readonly clockSkewSec?: number;
	/** Asks clients for a server nonce (RFC 9449 section 8): `hmacDpopNonce({ secret })`. Off by default. */
	readonly nonce?: DpopNonce;
}

export interface ResolvedDpop {
	readonly origin: string;
	/** The public path prefix: `''`, or `/api/v1` (no trailing slash). */
	readonly prefix: string;
	readonly replay: DpopReplayStore;
	readonly algorithms: readonly DpopAlgorithm[];
	readonly maxAgeSec: number;
	readonly clockSkewSec: number;
	readonly nonce: DpopNonce | undefined;
}

/** The public origin and path prefix the options name (a TypeError when they are no such base). */
function publicBase(options: DpopOptions): {
	readonly origin: string;
	readonly prefix: string;
} {
	const given = (options.origin ?? options.base) as string;
	const name = options.origin === undefined ? 'base' : 'origin';
	try {
		const url = new URL(given);
		if (
			(url.protocol !== 'https:' && url.protocol !== 'http:') ||
			(options.origin !== undefined && url.pathname !== '/') ||
			given.includes('?') ||
			given.includes('#') ||
			url.search !== '' ||
			url.hash !== '' ||
			url.username !== '' ||
			url.password !== ''
		) {
			throw new Error('not a base');
		}
		return { origin: url.origin, prefix: url.pathname.replace(/\/+$/, '') };
	} catch {
		throw new TypeError(
			name === 'origin'
				? `clavix: dpop.origin must be an origin such as "https://api.example.com", got ${JSON.stringify(given)}`
				: `clavix: dpop.base must be an origin and an optional path prefix such as "https://example.com/api/v1", with no query, fragment or userinfo, got ${JSON.stringify(given)}`,
		);
	}
}

/** The options, checked, with their defaults. */
export function resolveDpop(options: DpopOptions): ResolvedDpop {
	if ((options.origin === undefined) === (options.base === undefined)) {
		throw new TypeError(
			'clavix: dpop.origin or dpop.base is required, and only one of them',
		);
	}
	const { origin, prefix } = publicBase(options);
	if (typeof options.replay?.claim !== 'function') {
		throw new TypeError('clavix: dpop.replay is required');
	}
	const algorithms = options.algorithms ?? ['ES256', 'EdDSA'];
	if (
		algorithms.length === 0 ||
		!algorithms.every((a) => a === 'ES256' || a === 'EdDSA')
	) {
		throw new TypeError('clavix: dpop.algorithms takes ES256, EdDSA or both');
	}
	const maxAgeSec = options.maxAgeSec ?? 60;
	const clockSkewSec = options.clockSkewSec ?? 5;
	if (!(Number.isFinite(maxAgeSec) && maxAgeSec > 0)) {
		throw new TypeError(
			'clavix: dpop.maxAgeSec must be a finite number above 0',
		);
	}
	if (!(Number.isFinite(clockSkewSec) && clockSkewSec >= 0)) {
		throw new TypeError(
			'clavix: dpop.clockSkewSec must be a finite number, 0 or more',
		);
	}
	return {
		origin,
		prefix,
		replay: options.replay,
		algorithms,
		maxAgeSec,
		clockSkewSec,
		nonce: options.nonce,
	};
}
