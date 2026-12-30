/** The virus scanner an upload is checked with, as a shape, and what a kind says about it. */

import type { MaybePromise } from './kind-callbacks';

/** What a scanner answered about a whole body. */
export type MediaScanVerdict =
	| { readonly status: 'clean' }
	| { readonly status: 'infected'; readonly signature: string }
	| {
			readonly status: 'unscannable';
			readonly reason: 'encrypted' | 'limits' | 'too-large';
	  };

/** One scan, fed chunk by chunk. */
export interface MediaScanSession {
	/** Sends a chunk, and resolves once the scanner has taken it. */
	write(chunk: Uint8Array): Promise<void>;
	/** Says the body is complete, and resolves with the verdict. */
	end(): Promise<MediaScanVerdict>;
	/** Gives the scan up. */
	abort(): void;
}

/**
 * The scanner a kind is given: any object of this shape, `createScanner()`
 * from `@softistx/scan` among them. A rejection of `open`, `write` or `end`
 * means the scanner is unavailable.
 */
export interface MediaScanner {
	open(options?: {
		signal?: AbortSignal;
		timeoutMs?: number;
	}): Promise<MediaScanSession>;
}

/** What an accepted upload answers in `scan`. */
export type MediaScanStatus = 'clean' | 'pending' | 'unscannable';

/** What the `scanned` callback is given: the upload, and what became of its scan. */
export type MediaScanOutcome = {
	/** The upload's key; an `infected` one was removed. */
	readonly key: string;
	readonly contentType: string;
	readonly size: number;
} & (
	| { readonly status: 'clean' }
	/** Stored without a verdict (`onUnavailable: 'accept'`): scan it later. */
	| { readonly status: 'pending'; readonly error: unknown }
	| {
			readonly status: 'unscannable';
			readonly reason: 'encrypted' | 'limits' | 'too-large';
	  }
	/** Refused and removed. The signature is never answered to the caller. */
	| { readonly status: 'infected'; readonly signature: string }
);

/** What to do with an upload nobody could scan. */
export type MediaScanFallback = 'refuse' | 'accept';

/** A kind's `scan`. */
export interface MediaScan<Ctx> {
	readonly scanner: MediaScanner;
	/**
	 * When the scanner is unavailable: `'refuse'` (the default, a 503) or
	 * `'accept'` (stored, and answered `scan: 'pending'`). A function decides
	 * for each request that meets the failure.
	 */
	readonly onUnavailable?:
		| MediaScanFallback
		| ((ctx: Ctx) => MaybePromise<MediaScanFallback>);
	/**
	 * What to do with a file the scanner cannot look through (encrypted, over
	 * its limits): `'accept'` (the default, answered `scan: 'unscannable'`)
	 * or `'refuse'` (a 422 `unscannable`).
	 */
	readonly onUnscannable?: MediaScanFallback;
	/**
	 * How long each wait on the scanner may last (opening, a chunk, the
	 * verdict), in ms: 120 000 by default, since a scanner reloading its
	 * signatures can take over 30 s.
	 */
	readonly timeoutMs?: number;
	/** The `Retry-After` of the 503, in seconds: 30 by default. */
	readonly retryAfter?: number;
	/**
	 * Called with the outcome of each upload that is stored (after its
	 * renditions, before `uploaded`), and of each infected one refused. If it
	 * throws, what was stored is removed.
	 */
	readonly scanned?: (
		ctx: Ctx,
		outcome: MediaScanOutcome,
	) => MaybePromise<void>;
}

/** A kind's `scan` with its defaults filled in. */
export interface MediaScanSettings<Ctx> extends MediaScan<Ctx> {
	readonly onUnavailable: NonNullable<MediaScan<Ctx>['onUnavailable']>;
	readonly onUnscannable: MediaScanFallback;
	readonly timeoutMs: number;
	readonly retryAfter: number;
}
