import type { Timers } from './timers';

/** A manual clock for specs: `advance(ms)` runs the timers that come due. */
export function fakeTimers() {
	let now = 0;
	let next = 0;
	const pending = new Map<number, { at: number; fn: () => void }>();
	const timers: Timers = {
		set: (fn, ms) => {
			next += 1;
			pending.set(next, { at: now + ms, fn });
			return next;
		},
		clear: (handle) => {
			pending.delete(handle as number);
		},
	};
	return {
		timers,
		get pending() {
			return pending.size;
		},
		advance(ms: number) {
			const end = now + ms;
			for (;;) {
				const due = [...pending.entries()]
					.filter(([, timer]) => timer.at <= end)
					.sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
				if (!due) break;
				pending.delete(due[0]);
				now = due[1].at;
				due[1].fn();
			}
			now = end;
		},
	};
}
