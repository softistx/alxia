import { useEffect, useRef } from 'react';
import { useRevalidator } from 'react-router';

export interface RevalidateOnFocusOptions {
	/**
	 * How long the page must have been hidden (or the window out of focus)
	 * before coming back revalidates, in ms. Default `30_000`.
	 */
	readonly minHiddenMs?: number;
	/** `false` removes the listeners and revalidates nothing. Default `true`. */
	readonly enabled?: boolean;
}

/**
 * Runs the current route's loaders again when the user comes back to the page:
 * the tab becomes visible (`visibilitychange`) or the window gains focus after
 * having been hidden, or out of focus, for at least `minHiddenMs` (30 s by
 * default). A quicker return does nothing, and a revalidation already in
 * flight is not doubled. No timer runs (`useVisibleRevalidation` is the
 * polling one). `enabled: false` removes the listeners. They are removed on
 * unmount too, and on the server nothing starts (effects do not run).
 */
export function useRevalidateOnFocus(
	options: RevalidateOnFocusOptions = {},
): void {
	const { minHiddenMs = 30_000, enabled = true } = options;
	const revalidator = useRevalidator();
	const latest = useRef(revalidator);
	latest.current = revalidator;

	useEffect(() => {
		if (!enabled) return;
		let leftAt: number | undefined;
		const left = () => {
			leftAt ??= Date.now();
		};
		const back = () => {
			const since = leftAt;
			leftAt = undefined;
			if (since === undefined || Date.now() - since < minHiddenMs) return;
			if (latest.current.state === 'idle') void latest.current.revalidate();
		};
		const onVisibility = () => {
			if (document.visibilityState === 'hidden') left();
			else back();
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('blur', left);
		window.addEventListener('focus', back);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('blur', left);
			window.removeEventListener('focus', back);
		};
	}, [minHiddenMs, enabled]);
}
