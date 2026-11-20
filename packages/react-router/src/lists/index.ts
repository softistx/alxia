/**
 * `@softistx/alxia-react-router/lists`: the hooks of a list screen whose state is the
 * URL (a search, filters, a cursor), and their loader helpers (`orFailed`,
 * `connectionPage`, `nodesOf`). `react` and `react-router` are its only
 * imports, and every hook renders on the server.
 */

export {
	type ConnectionPage,
	type ConnectionPageOptions,
	type ConnectionSlice,
	connectionPage,
	DEFAULT_MAX_FIRST,
	type FetchConnectionPage,
} from './connection-page';
export { type EdgesConnection, nodesOf } from './nodes-of';
export {
	FAILED,
	type FailedPage,
	isFailedPage,
	orFailed,
} from './or-failed';
export {
	DEFAULT_CURSOR_PARAM,
	type PagedRows,
	type PagedRowsOptions,
	usePagedRows,
} from './use-paged-rows';
export { useSameRouteLoading } from './use-same-route-loading';
export {
	type SearchChange,
	type SearchChangeOptions,
	useSearchChange,
} from './use-search-change';
