/**
 * `@softistx/alxia-react-router/oauth`: the server side of the screen where a viewer
 * allows or denies an OAuth client, and the account's connected apps (the
 * GraphQL of `@softistx/janus-oauth/graphql`): `oauthConsent`'s loader and action
 * and `oauthGrants`' list and revoke, over the app's own GraphQL calls, and
 * the pure helpers they use. It may import `react-router`, `/errors`' files
 * and `/session`'s step-up code, nothing else. The page's hook is
 * `/oauth/react`.
 */

export {
	type DataRefusal,
	isRouteRefusal,
	type RouteRefusal,
	routeRefusalStatus,
} from '../errors/route-refusal';
export type {
	ConsentAnswer,
	ConsentBound,
	ConsentDecisionIntent,
} from './answer';
export {
	boundConsentRequest,
	CONSENT_COOKIE,
	CONSENT_COOKIE_MAX_AGE,
	CONSENT_COOKIE_PLAIN,
	CONSENT_PATH,
	CONSENT_REQUEST_HEADER,
	type ConsentBinding,
	consentBindingCookie,
	consentBindingOf,
	consentCookieName,
	consentRequestOf,
} from './binding';
export {
	type ConsentInput,
	type ConsentOptions,
	type ConsentRedirect,
	type ConsentRoute,
	consentShouldRevalidate,
	oauthConsent,
} from './consent';
export {
	type GrantLike,
	type GrantScope,
	type GrantScopeInfo,
	type GrantsOptions,
	type GrantsRoute,
	type ListedGrant,
	oauthGrants,
	type RevokeResult,
} from './grants';
export { followableRedirect, requestIdOf } from './model';
