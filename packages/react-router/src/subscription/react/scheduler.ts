import type { Timers } from './timers';

export const REVALIDATE_DEBOUNCE_MS = 300;
/** A steady stream of events still reads the page again at least this often. */
export const REVALIDATE_MAX_WAIT_MS = 2000;

/**
 * A debounced "read again": quiet for 300 ms, or 2 s after the first request
 * of a burst, whichever comes first; one `fire` per window.
 */
export function createRevalidateScheduler(timers: Timers, fire: () => void) {
	let debounce: unknown;
	let maxWait: unknown;

	const cancel = () => {
		if (debounce !== undefined) timers.clear(debounce);
		if (maxWait !== undefined) timers.clear(maxWait);
		debounce = undefined;
		maxWait = undefined;
	};
	const run = () => {
		cancel();
		fire();
	};

	return {
		request() {
			if (debounce !== undefined) timers.clear(debounce);
			debounce = timers.set(run, REVALIDATE_DEBOUNCE_MS);
			maxWait ??= timers.set(run, REVALIDATE_MAX_WAIT_MS);
		},
		cancel,
	};
}
