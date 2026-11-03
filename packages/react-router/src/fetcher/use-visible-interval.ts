import { useEffect, useRef } from 'react';

export interface VisibleIntervalOptions {
	/** `false` stops the timer. Default `true`. */
	readonly enabled?: boolean;
	/**
	 * Run the callback as soon as a hidden page becomes visible again, when at
	 * least the interval has passed since its last run. Default `true`.
	 */
	readonly runOnVisible?: boolean;
}

/**
 * Runs `callback` every `ms` **only while the page is visible**
 * (`document.visibilityState`), for a screen that has no real-time channel
 * (a revalidation, a fetcher's `load`). A tick that fires while the page is
 * hidden is skipped; when the page becomes visible again after at least `ms`
 * since the last run, the callback runs at once (`runOnVisible`); a page that
 * comes back sooner waits for the next tick. The timer and the listener are
 * cleared on unmount and while `enabled` is false. `ms` must be positive.
 *
 * The callback is read from a ref: a new function each render never restarts
 * the timer, and the latest one runs. Skipping a read already in flight is the
 * callback's to decide. On the server nothing starts (effects do not run).
 */
export function useVisibleInterval(
	callback: () => void,
	ms: number,
	options: VisibleIntervalOptions = {},
): void {
	const { enabled = true, runOnVisible = true } = options;
	const latest = useRef(callback);
	latest.current = callback;

	useEffect(() => {
		if (!enabled || ms <= 0) return;
		let last = Date.now();
		const run = () => {
			if (document.visibilityState !== 'visible') return;
			last = Date.now();
			latest.current();
		};
		const timer = setInterval(run, ms);
		const back = () => {
			if (runOnVisible && Date.now() - last >= ms) run();
		};
		document.addEventListener('visibilitychange', back);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', back);
		};
	}, [ms, enabled, runOnVisible]);
}
