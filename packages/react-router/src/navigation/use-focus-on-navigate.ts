import { type RefObject, useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Moves focus to the element the returned ref is on (the page heading) after a
 * client navigation: a `PUSH` or a `POP` that changed the pathname. It does
 * nothing on the first render (a load or a reload), on a `REPLACE` (a search
 * change of the same page) and when only the search or the hash changed.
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
	const previous = useRef(pathname);

	useEffect(() => {
		if (previous.current === pathname) return;
		previous.current = pathname;
		if (navigationType === 'REPLACE') return;
		const element = ref.current;
		if (!element) return;
		if (!element.hasAttribute('tabindex')) element.tabIndex = -1;
		element.focus();
	}, [pathname, navigationType]);

	return ref;
}
