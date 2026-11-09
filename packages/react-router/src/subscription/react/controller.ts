import { classifyEnd } from './classify';
import { createReconnector } from './reconnect';
import { createRevalidateScheduler } from './scheduler';
import { globalTimers, type Timers } from './timers';
import { createVersions } from './versions';

/** What the live subscription is doing, for the page's indicator. */
export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'stopped';

export type LiveControllerOptions<T> = {
	/** Which thing an event is about. With `versionOf`, enables dedupe; an event with no key is never dropped. */
	keyOf?: ((change: T) => string | null | undefined) | undefined;
	/** How new the event's state is; below the highest seen for its key, it is dropped. */
	versionOf?: ((change: T) => number) | undefined;
	/** Opens the stream again. */
	restart: () => void;
	/** Reads the page's data again; at most once per debounce window. Without it, nothing is read again. */
	revalidate?: (() => void) | undefined;
	/** An event newer than any seen for its key. */
	onChange: (change: T) => void;
	onStatus: (status: LiveStatus) => void;
	timers?: Timers | undefined;
	random?: (() => number) | undefined;
};

/**
 * The rules of a live stream, apart from React so they can be tested with a
 * fake clock: events are hints with no replay, so the page reads again on
 * every reopen after the first, keeps the highest version per key,
 * reconnects with a growing wait, and stops on a refusal.
 */
export function createLiveController<T>(options: LiveControllerOptions<T>) {
	const timers = options.timers ?? globalTimers;
	const versions = createVersions();
	let status: LiveStatus = 'connecting';
	let opened = false;

	const setStatus = (next: LiveStatus) => {
		if (next === status) return;
		status = next;
		options.onStatus(next);
	};
	const reconnector = createReconnector(
		timers,
		options.random ?? Math.random,
		options.restart,
	);
	const reads = createRevalidateScheduler(timers, () => options.revalidate?.());
	const dispose = () => {
		reconnector.cancel();
		reads.cancel();
	};
	const stop = () => {
		setStatus('stopped');
		dispose();
	};
	const fresh = (change: T): boolean => {
		const key = options.keyOf?.(change);
		if (key == null || !options.versionOf) return true;
		return versions.accept(key, options.versionOf(change));
	};
	const requestRevalidate = () => {
		if (status !== 'stopped' && options.revalidate) reads.request();
	};

	return {
		get status() {
			return status;
		},
		/** The stream is accepted. Anything sent while it was down is lost, so after the first open the page reads again. */
		open() {
			if (status === 'stopped') return;
			reconnector.reset();
			setStatus('live');
			if (opened) requestRevalidate();
			opened = true;
		},
		/** A result; false when it is stale. */
		data(change: T): boolean {
			if (status === 'stopped' || !fresh(change)) return false;
			options.onChange(change);
			return true;
		},
		revalidate: requestRevalidate,
		/** The stream ended (clean, or failed with `error`): open it again, unless the refusal is permanent. */
		ended(error?: unknown) {
			if (status === 'stopped') return;
			const end = classifyEnd(error);
			if (end.kind === 'stop') return stop();
			setStatus('reconnecting');
			reconnector.schedule(end.afterMs);
		},
		/** The session is over (a 401): stopped until `retry`. */
		unauthenticated: stop,
		/** The user asks again after a stop. */
		retry() {
			dispose();
			reconnector.reset();
			status = 'connecting';
			options.onStatus('connecting');
			options.restart();
		},
		dispose,
	};
}
