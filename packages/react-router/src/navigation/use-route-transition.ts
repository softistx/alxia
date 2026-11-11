import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

/** Default length of the transition, in milliseconds. */
export const DEFAULT_TRANSITION_MS = 200;

export interface RouteTransition {
	/** The pathname the page is on. */
	pathname: string;
	/**
	 * `true` for `duration` ms after the pathname changed; `false` on the first
	 * render and when only the search or the hash changed. Put the fade class on
	 * the content while it is `true`; `pathname` makes a fitting `key`.
	 */
	transitioning: boolean;
}

/**
 * Tells a layout when to fade its content: only when the pathname changes,
 * never for a search change of the same page or on the first render, so a
 * server-rendered page paints without a flash. It renders on the server.
 */
export function useRouteTransition(
	duration: number = DEFAULT_TRANSITION_MS,
): RouteTransition {
	const { pathname } = useLocation();
	const [settled, setSettled] = useState(pathname);
	const transitioning = settled !== pathname;

	useEffect(() => {
		if (settled === pathname) return;
		const timer = setTimeout(() => setSettled(pathname), duration);
		return () => clearTimeout(timer);
	}, [settled, pathname, duration]);

	return { pathname, transitioning };
}
