/**
 * `@softistx/alxia-react-router/navigation`: the two behaviours every layout rewrites,
 * focus on the page heading after a client navigation and a fade only when the
 * pathname changes. `react` and `react-router` are its only imports, and both
 * hooks render on the server.
 */

export { useFocusOnNavigate } from './use-focus-on-navigate';
export {
	DEFAULT_TRANSITION_MS,
	type RouteTransition,
	useRouteTransition,
} from './use-route-transition';
