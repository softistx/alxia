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
	readonly origin: string;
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
	readonly replay: DpopReplayStore;
	readonly algorithms: readonly DpopAlgorithm[];
	readonly maxAgeSec: number;
	readonly clockSkewSec: number;
	readonly nonce: DpopNonce | undefined;
}

/** The options, checked, with their defaults. */
export function resolveDpop(options: DpopOptions): ResolvedDpop {
	let origin: string;
	try {
		const url = new URL(options.origin);
		if (
			(url.protocol !== 'https:' && url.protocol !== 'http:') ||
			url.pathname !== '/' ||
			url.search !== '' ||
			url.hash !== '' ||
			url.username !== '' ||
			url.password !== ''
		) {
			throw new Error('not an origin');
		}
		origin = url.origin;
	} catch {
		throw new TypeError(
			`clavix: dpop.origin must be an origin such as "https://api.example.com", got ${JSON.stringify(options.origin)}`,
		);
	}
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
		replay: options.replay,
		algorithms,
		maxAgeSec,
		clockSkewSec,
		nonce: options.nonce,
	};
}
