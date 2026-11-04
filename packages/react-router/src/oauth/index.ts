/**
 * `@alxia/react-router/oauth`: the server side of the screen where a viewer
 * allows or denies an OAuth client (the GraphQL of `@nxgt/janus-oauth/graphql`):
 * a loader and an action for one route over the app's own GraphQL calls, and
 * the pure helpers they use. It may import `react-router`, `/errors`' files
 * and `/session`'s step-up code, nothing else. The page's hook is
 * `/oauth/react`.
 */
export type { ConsentAnswer, ConsentDecisionIntent } from './answer';
export {
	type ConsentInput,
	type ConsentOptions,
	type ConsentRedirect,
	type ConsentRoute,
	consentShouldRevalidate,
	oauthConsent,
} from './consent';
export { followableRedirect, requestIdOf } from './model';
