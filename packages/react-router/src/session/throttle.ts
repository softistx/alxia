/** What `createSignInThrottle` takes; every field has a default. */
export interface SignInThrottleOptions {
	/** Failures one key may make within `windowMs` before it waits. 5 by default. */
	readonly max?: number | undefined;
	/** The per-key window, in milliseconds. 15 minutes by default. */
	readonly windowMs?: number | undefined;
	/** How many keys are held; past it the oldest is dropped. 10 000 by default. */
	readonly maxKeys?: number | undefined;
	/** Failures, all keys together, within `globalWindowMs` before every sign-in is delayed. 100 by default. */
	readonly globalMax?: number | undefined;
	/** The global window, in milliseconds: also the longest the global delay lasts. 1 minute by default. */
	readonly globalWindowMs?: number | undefined;
	/**
	 * What the global bucket does past `globalMax`: `'refuse'` (the default) makes `wait` answer
	 * the seconds left for every key; `'delay'` leaves `wait` per key and gives `globalDelay` a bounded delay instead.
	 */
	readonly globalMode?: 'refuse' | 'delay' | undefined;
	/** In `'delay'` mode, the longest `globalDelay` answers, in milliseconds. 3 000 by default. */
	readonly maxDelayMs?: number | undefined;
	/** Password verifications that run at once. 2 by default. */
	readonly maxConcurrentVerifies?: number | undefined;
	/** Verifications that wait for a slot; past it `verify` answers `{ busy: true }`. 4 by default; 0 for none. */
	readonly maxQueuedVerifies?: number | undefined;
	/** The clock, in milliseconds. `Date.now` by default; inject one in a test. */
	readonly now?: (() => number) | undefined;
}

/** What `verify` answers: the task's value, or a refusal because the queue was full. */
export type VerifyResult<T> =
	| { readonly busy: false; readonly value: T }
	| { readonly busy: true };

/** A per-process sign-in throttle. */
export interface SignInThrottle {
	/** Seconds to wait before this key may try again, 0 when it may. Records nothing. */
	wait(key: string): number;
	/**
	 * Milliseconds to slow this attempt down because of the global bucket, 0 when it needs none.
	 * Always 0 in the default `'refuse'` mode. In `'delay'` mode it is 0 below `globalMax` failures in the window,
	 * then grows by `maxDelayMs / globalMax` with each failure past it, up to `maxDelayMs`. Records nothing.
	 */
	globalDelay(): number;
	/** Record a failed attempt for the key (and in the global bucket). */
	fail(key: string): void;
	/** Forget the key's failures after a successful sign-in. The global bucket is left alone. */
	clear(key: string): void;
	/** Run a password verification under the concurrency limit, or refuse when the wait queue is full. A rejection of `task` passes through and frees its slot. */
	verify<T>(task: () => Promise<T>): Promise<VerifyResult<T>>;
	/** How many keys are held now. */
	readonly size: number;
}

const DEFAULTS = {
	max: 5,
	windowMs: 15 * 60_000,
	maxKeys: 10_000,
	globalMax: 100,
	globalWindowMs: 60_000,
	maxDelayMs: 3_000,
	maxConcurrentVerifies: 2,
	maxQueuedVerifies: 4,
} as const;

function positive(name: string, value: number, allowZero = false): number {
	const ok = Number.isInteger(value) && (allowZero ? value >= 0 : value > 0);
	if (!ok) {
		throw new TypeError(
			`createSignInThrottle(): ${name} must be a positive integer${allowZero ? ' or 0' : ''}; got ${String(value)}.`,
		);
	}
	return value;
}

/**
 * A failed-attempt throttle for a password sign-in, in this process's memory:
 * `max` failures per key within `windowMs`, a bounded number of keys, a global
 * bucket that delays every sign-in for a few seconds rather than locking an
 * account (or, with `globalMode: 'delay'`, leaves `wait` per key and gives
 * `globalDelay`, a bounded delay that grows with the excess), and `verify`, which holds password hashing (argon2 at 64 MiB each)
 * to a small concurrency. Each process counts alone: behind several instances
 * the limits multiply. Pass the lower-cased address as the key.
 *
 * @example
 * const throttle = createSignInThrottle({ max: 5, windowMs: 15 * 60_000 });
 * // in the sign-in action
 * const seconds = throttle.wait(email);
 * if (seconds > 0) return tooMany(seconds);
 * const checked = await throttle.verify(() => Bun.password.verify(password, hash));
 * if (checked.busy) return tryLater();
 * if (!checked.value) { throttle.fail(email); return refused(); }
 * throttle.clear(email);
 */
export function createSignInThrottle(
	options: SignInThrottleOptions = {},
): SignInThrottle {
	const max = positive('max', options.max ?? DEFAULTS.max);
	const windowMs = positive('windowMs', options.windowMs ?? DEFAULTS.windowMs);
	const maxKeys = positive('maxKeys', options.maxKeys ?? DEFAULTS.maxKeys);
	const globalMax = positive(
		'globalMax',
		options.globalMax ?? DEFAULTS.globalMax,
	);
	const globalWindowMs = positive(
		'globalWindowMs',
		options.globalWindowMs ?? DEFAULTS.globalWindowMs,
	);
	const mode = options.globalMode ?? 'refuse';
	if (mode !== 'refuse' && mode !== 'delay') {
		throw new TypeError(
			`createSignInThrottle(): globalMode must be 'refuse' or 'delay'; got ${String(mode)}.`,
		);
	}
	const maxDelayMs = positive(
		'maxDelayMs',
		options.maxDelayMs ?? DEFAULTS.maxDelayMs,
	);
	// The refusing bucket needs globalMax failures; the delaying one counts the excess too.
	const globalKept = mode === 'delay' ? globalMax * 2 : globalMax;
	const slots = positive(
		'maxConcurrentVerifies',
		options.maxConcurrentVerifies ?? DEFAULTS.maxConcurrentVerifies,
	);
	const queueLimit = positive(
		'maxQueuedVerifies',
		options.maxQueuedVerifies ?? DEFAULTS.maxQueuedVerifies,
		true,
	);
	const now = options.now ?? Date.now;

	// A Map keeps insertion order: the first key is the oldest.
	const failures = new Map<string, number[]>();
	let global: number[] = [];

	const recent = (key: string, at: number): number[] => {
		const kept = (failures.get(key) ?? []).filter(
			(time) => at - time < windowMs,
		);
		if (kept.length === 0) failures.delete(key);
		return kept;
	};
	const seconds = (ms: number): number => Math.ceil(ms / 1000);

	let running = 0;
	const queue: Array<() => void> = [];
	const release = () => {
		const next = queue.shift();
		if (next) next();
		else running--;
	};

	return {
		wait(key) {
			const at = now();
			let wait = 0;
			const kept = recent(key, at);
			if (kept.length >= max) {
				wait = seconds(windowMs - (at - (kept[0] as number)));
			}
			global = global.filter((time) => at - time < globalWindowMs);
			if (mode === 'refuse' && global.length >= globalMax) {
				wait = Math.max(
					wait,
					seconds(globalWindowMs - (at - (global[0] as number))),
				);
			}
			return wait;
		},
		globalDelay() {
			if (mode !== 'delay') return 0;
			const at = now();
			global = global.filter((time) => at - time < globalWindowMs);
			if (global.length < globalMax) return 0;
			const excess = global.length - globalMax + 1;
			return Math.min(maxDelayMs, Math.ceil((maxDelayMs * excess) / globalMax));
		},
		fail(key) {
			const at = now();
			const kept = [...recent(key, at), at].slice(-max);
			failures.delete(key);
			failures.set(key, kept);
			if (failures.size > maxKeys) {
				const oldest = failures.keys().next().value;
				if (oldest !== undefined) failures.delete(oldest);
			}
			global = [
				...global.filter((time) => at - time < globalWindowMs),
				at,
			].slice(-globalKept);
		},
		clear(key) {
			failures.delete(key);
		},
		async verify(task) {
			if (running >= slots) {
				if (queue.length >= queueLimit) return { busy: true };
				await new Promise<void>((resolve) => queue.push(resolve));
			} else {
				running++;
			}
			try {
				return { busy: false, value: await task() };
			} finally {
				release();
			}
		},
		get size() {
			return failures.size;
		},
	};
}
