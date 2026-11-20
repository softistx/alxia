/**
 * `@softistx/alxia-react-router/help/check`: the coverage check of the flow docs
 * against the route config and the captures, for the green bar. It reads
 * files, so it runs in Bun or Node, never in the page.
 */
export {
	type CheckHelpOptions,
	type CheckHelpResult,
	checkHelp,
	type HelpProblem,
	readRouteConfig,
} from './check';
export {
	type FlatRoute,
	flattenRoutes,
	matchesIgnore,
	type RouteEntry,
	routeId,
} from './routes';
