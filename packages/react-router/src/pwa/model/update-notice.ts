/**
 * @deprecated "Later" no longer writes to storage: it dismisses the version
 * on offer, in memory. Kept so existing imports keep compiling.
 */
export const UPDATE_LATER_KEY = 'alxia.update-later';

/** @deprecated The notice no longer reads or writes a storage. */
export type NoticeStorage = {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
};

/** How long after "Later" a resume offers the waiting version again. */
export const UPDATE_RESUME_DELAY_MS = 30 * 60 * 1000;

/** The part of `document` the notice listens to for a resume. */
export type ResumeTarget = {
	readonly visibilityState: string;
	addEventListener(type: 'visibilitychange', listener: () => void): void;
	removeEventListener(type: 'visibilitychange', listener: () => void): void;
};

/** Options of `createUpdateNotice`. */
export type UpdateNoticeOptions = {
	/** The clock, in milliseconds. `Date.now` by default. */
	now?: () => number;
	/** The page whose `visibilitychange` is a resume. `document` by default, nothing on the server. */
	target?: () => ResumeTarget | undefined;
	/** Delay after "Later" before a resume offers the version again. 30 minutes by default. */
	resumeAfterMs?: number;
};

/** What the notice offers while a new version waits. */
export type UpdateNotice = {
	/** Moves the page onto the new version: the worker's `apply`. */
	reload: () => void;
	/** Hides the version on offer: a newer one, or a resume after a while, shows it again. */
	later: () => void;
};

/** What `createUpdateNotice` returns: the shape `useSyncExternalStore` takes. */
export interface UpdateNoticeStore {
	/** A new version waits: `apply` moves the page onto it. */
	offer(apply: () => void): void;
	/** The notice to show, if any (the same object until it changes). */
	current(): UpdateNotice | undefined;
	/** Calls `listener` on each change; returns the function that stops it. */
	subscribe(listener: () => void): () => void;
}

/**
 * The update notice's state: offered by the worker's registration, read by
 * the banners. "Later" dismisses the version on offer only, in memory: a new
 * `offer` with another `apply`, or the page becoming visible again at least
 * `resumeAfterMs` after "Later", shows the notice again. The first two
 * arguments are kept for compatibility and ignored.
 */
export function createUpdateNotice(
	_storage?: () => NoticeStorage | undefined,
	_key?: string,
	options: UpdateNoticeOptions = {},
): UpdateNoticeStore {
	const now = options.now ?? Date.now;
	const resumeAfterMs = options.resumeAfterMs ?? UPDATE_RESUME_DELAY_MS;
	const target =
		options.target ??
		(() => (typeof document === 'undefined' ? undefined : document));
	let reload: (() => void) | undefined;
	let dismissed: (() => void) | undefined;
	let dismissedAt = 0;
	let notice: UpdateNotice | undefined;
	let watching: ResumeTarget | undefined;
	const listeners = new Set<() => void>();

	const onVisibility = () => {
		if (watching?.visibilityState !== 'visible') return;
		if (now() - dismissedAt < resumeAfterMs) return;
		dismissed = undefined;
		refresh();
	};
	const later = () => {
		dismissed = reload;
		dismissedAt = now();
		const page = target();
		if (page && !watching) {
			watching = page;
			page.addEventListener('visibilitychange', onVisibility);
		}
		refresh();
	};
	function refresh() {
		notice = reload && reload !== dismissed ? { reload, later } : undefined;
		if (!dismissed && watching) {
			watching.removeEventListener('visibilitychange', onVisibility);
			watching = undefined;
		}
		for (const listener of listeners) listener();
	}

	return {
		offer(apply) {
			reload = apply;
			refresh();
		},
		current: () => notice,
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}

/** @deprecated The notice no longer uses a storage; returns `sessionStorage` or nothing. */
export const sessionStore = (): NoticeStorage | undefined =>
	typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
