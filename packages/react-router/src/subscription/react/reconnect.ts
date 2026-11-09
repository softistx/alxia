import { backoffDelay } from './backoff';
import type { Timers } from './timers';

/** One pending restart at a time, after a growing wait that an open resets. */
export function createReconnector(
	timers: Timers,
	random: () => number,
	restart: () => void,
) {
	let attempt = 0;
	let pending: unknown;

	const cancel = () => {
		if (pending !== undefined) timers.clear(pending);
		pending = undefined;
	};

	return {
		/** Restart after the backoff, or `afterMs` when that is longer. */
		schedule(afterMs = 0) {
			cancel();
			const wait = Math.max(afterMs, backoffDelay(attempt, random()));
			pending = timers.set(() => {
				pending = undefined;
				restart();
			}, wait);
			attempt += 1;
		},
		reset() {
			attempt = 0;
		},
		cancel,
	};
}
