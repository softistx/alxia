# Focus and fade on navigation

Two behaviours belong to a layout and every app rewrites them: moving focus to
the page heading after a client navigation (so a screen reader announces the new
page and a keyboard user starts at its top), and fading the content only when
the page changes. `@softistx/alxia-react-router/navigation` holds both. `react` and
`react-router` are its only imports, and both hooks render on the server.

```tsx
// app/routes/layout.tsx
import { useFocusOnNavigate, useRouteTransition } from '@softistx/alxia-react-router/navigation';
import { Outlet } from 'react-router';

export default function Layout() {
	const headingRef = useFocusOnNavigate();
	const { pathname, transitioning } = useRouteTransition();
	return (
		<main>
			<h1 ref={headingRef}>Dashboard</h1>
			<div key={pathname} className={transitioning ? 'fade-in' : undefined}>
				<Outlet />
			</div>
		</main>
	);
}
```

## `useFocusOnNavigate()`

Returns a ref for the element to focus (default type `HTMLHeadingElement`;
`useFocusOnNavigate<HTMLDivElement>()` for another). Focus moves when the
navigation type is `PUSH` or `POP` **and** the pathname changed. It does not
move on the first render (a load or a reload), on a `REPLACE` (the search
change of a list), or when only the search or the hash changed. The element
gets `tabIndex={-1}` if it has no `tabindex`, so it takes focus without joining
the tab order. It works in a layout that stays mounted and in a heading each route renders (the last pathname is kept across instances). A `REPLACE` never focuses, even to another pathname.

## `useRouteTransition(duration = 200)`

Returns `{ pathname, transitioning }`. `transitioning` is `true` for `duration`
ms after the pathname changed, and `false` on the first render (a
server-rendered page paints without a flash) and for a search or hash change.
Put the animation class on the content while it is `true`:

```css
@media (prefers-reduced-motion: no-preference) {
	.fade-in { animation: fade-in 200ms ease-out; }
}
@keyframes fade-in { from { opacity: 0; } }
```

Keep `duration` equal to the animation's length.
