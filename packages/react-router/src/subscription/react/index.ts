/**
 * `@softistx/alxia-react-router/subscription/react`: `useLiveSubscription`, a GraphQL
 * subscription kept alive in the browser (reconnect with a growing wait,
 * end classification, version dedupe, a debounced revalidate), and the pure
 * rules behind it. It pairs with `createSubscriptionProxy` from
 * `@softistx/alxia-react-router/subscription`. `react` and `@softistx/graphql-client` are
 * its only imports.
 */
export { BACKOFF_MAX_MS, BACKOFF_MIN_MS, backoffDelay } from './backoff';
export { classifyEnd, type EndKind } from './classify';
export {
	createLiveController,
	type LiveControllerOptions,
	type LiveStatus,
} from './controller';
export {
	createRevalidateScheduler,
	REVALIDATE_DEBOUNCE_MS,
	REVALIDATE_MAX_WAIT_MS,
} from './scheduler';
export {
	type LiveControls,
	type LiveSubscription,
	type UseLiveSubscriptionOptions,
	useLiveSubscription,
} from './use-live-subscription';
export { createVersions } from './versions';
