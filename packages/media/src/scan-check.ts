/** The check `defineMediaKind` makes of a kind's `scan`. */

import type { MediaScan, MediaScanSettings } from './scan-types';

/** The longest delay a timer holds. */
export const LONGEST_DELAY = 2_147_483_647;

const isFallback = (value: unknown) => value === 'refuse' || value === 'accept';

/** A kind's `scan` with its defaults, or `undefined` for a kind that scans nothing. */
export function checkScan<Ctx>(
	where: string,
	scan: MediaScan<Ctx> | undefined,
): MediaScanSettings<Ctx> | undefined {
	if (scan === undefined) return undefined;
	const {
		scanner,
		onUnavailable = 'refuse',
		onUnscannable = 'accept',
		timeoutMs = 120_000,
		retryAfter = 30,
		scanned,
	} = scan;
	if (typeof scanner?.open !== 'function') {
		throw new TypeError(`${where}: scan.scanner must have an open method`);
	}
	if (typeof onUnavailable !== 'function' && !isFallback(onUnavailable)) {
		throw new TypeError(
			`${where}: scan.onUnavailable must be 'refuse', 'accept' or a function`,
		);
	}
	if (!isFallback(onUnscannable)) {
		throw new TypeError(
			`${where}: scan.onUnscannable must be 'refuse' or 'accept'`,
		);
	}
	if (
		!Number.isInteger(timeoutMs) ||
		timeoutMs < 1 ||
		timeoutMs > LONGEST_DELAY
	) {
		throw new TypeError(
			`${where}: scan.timeoutMs must be a whole number of milliseconds, 1 to ${LONGEST_DELAY}`,
		);
	}
	if (!Number.isSafeInteger(retryAfter) || retryAfter < 1) {
		throw new TypeError(
			`${where}: scan.retryAfter must be a whole number of seconds, 1 or more`,
		);
	}
	if (scanned !== undefined && typeof scanned !== 'function') {
		throw new TypeError(`${where}: scan.scanned must be a function`);
	}
	return {
		scanner,
		onUnavailable,
		onUnscannable,
		timeoutMs,
		retryAfter,
		...(scanned !== undefined && { scanned }),
	};
}
