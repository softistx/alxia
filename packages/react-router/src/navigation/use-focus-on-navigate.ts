import { type RefObject, useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * The pathname the last mounted hook saw, kept across instances so a heading
 * rendered by each route (which mounts fresh on a navigation) still knows the
 * page changed. Effects run on the client only, so the server never sets it.
 */
let lastPathname: string | undefined;

/** Forgets the last pathname (for specs). */
export function resetNavigationFocus(): void {
	lastPathname = undefined;
}

/**
 * Moves focus to the element the returned ref is on (the page heading) after a
 * client navigation: a `PUSH` or a `POP` that changed the pathname. It does
 * nothing on the first render (a load or a reload), on a `REPLACE` (even to
 * another pathname) and when only the search or the hash changed. It works in a
 * layout that stays mounted and in a heading each route renders.
 *
 * The element gets `tabIndex={-1}` when it has none, so a heading can take
 * focus without joining the tab order. `preventScroll` is `false`: the page
 * scrolls to the heading, as after a full page load.
 */
export function useFocusOnNavigate<
	T extends HTMLElement = HTMLHeadingElement,
>(): RefObject<T | null> {
	const ref = useRef<T | null>(null);
	const { pathname } = useLocation();
	const navigationType = useNavigationType();

	useEffect(() => {
		const previous = lastPathname;
		lastPathname = pathname;
		if (previous === undefined || previous === pathname) return;
		if (navigationType === 'REPLACE') return;
		const element = ref.current;
		if (!element) return;
		if (!element.hasAttribute('tabindex')) element.tabIndex = -1;
		element.focus();
	}, [pathname, navigationType]);

	return ref;
}
