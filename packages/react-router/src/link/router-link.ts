import { createElement, type ReactElement, type RefAttributes } from 'react';
import { Link, type LinkProps, type To } from 'react-router';

/**
 * The props of {@link RouterLink}: React Router's `Link` props, with the
 * destination given as `href` (what a design system's link component hands
 * over) or as `to` (React Router's own name), never both.
 */
export type RouterLinkProps = Omit<LinkProps, 'to'> &
	RefAttributes<HTMLAnchorElement> &
	({ href: To; to?: undefined } | { to: To; href?: undefined });

/**
 * React Router's `Link` for a UI library that renders its links through a
 * component of its own (a `LinkComponentProvider`): it receives `href` and
 * spreads every other prop (`className`, `children`, `aria-*`, `ref`, ...)
 * onto the anchor. Navigation stays client-side and `<Link>`'s own props
 * (`prefetch`, `replace`, `reloadDocument`, ...) still apply.
 *
 * `prefetch` is `'intent'` by default, where `<Link>`'s own is `'none'`: a
 * hover, a focus or a touch loads the target's modules and runs its loaders
 * ahead of the click. Give `prefetch="none"` to a link whose loaders must
 * run on a click only (a `GET` that signs in or out, or spends something).
 * A link that leaves the client-side router (`reloadDocument`, `download`, a
 * `target` other than `_self`) is not prefetched unless it says so.
 *
 * ```tsx
 * <LinkComponentProvider component={RouterLink}>...</LinkComponentProvider>
 * ```
 */
export function RouterLink({
	href,
	to,
	prefetch,
	...props
}: RouterLinkProps): ReactElement {
	// The union guarantees one of the two is set; TypeScript cannot see it
	// through the destructuring, hence the cast.
	return createElement(Link, {
		...props,
		prefetch: prefetch ?? (leavesTheRouter(props) ? 'none' : 'intent'),
		to: (href ?? to) as To,
	});
}

/** Whether the click is the browser's: a prefetch of its data would be thrown away. */
function leavesTheRouter({
	reloadDocument,
	download,
	target,
}: Pick<LinkProps, 'reloadDocument' | 'download' | 'target'>): boolean {
	return (
		reloadDocument === true ||
		download !== undefined ||
		(target !== undefined && target !== '_self')
	);
}
