/**
 * `@softistx/alxia-react-router/clavix`: a BFF that signs in with Clavix,
 * provider-only by default: `clavixRoutes()` gives the sign-in, callback and
 * sign-out route modules, the sign-in page's decision, the session helpers
 * (a DPoP `fetch` for the API at its internal address, an ended session, the
 * refreshed cookie) and the relays for `/media` and `/live`. It sits on `/oidc`
 * and imports `react-router`, `/session`'s cookie helpers, `/errors`' `page-path`
 * and `jose` (an optional peer), nothing else; it does not need `@softistx/alxia-clavix`.
 */

export type {
	SignInLimit,
	SignInStep,
	SignInVerdict,
} from '../oidc/limit';
export type { SessionCall, SessionLimit } from '../oidc/session-limit';
export { HOME, safeNext } from '../session/model/safe-next';
export {
	type ClavixAccountMessages,
	clavixAccountMessages,
	clavixAccountUrl,
} from './account';
export {
	type ApiUrls,
	ClavixOriginError,
	rewritingFetch,
	type Send,
} from './api-url';
export {
	type ClavixPaths,
	type ClavixRoutes,
	type ClavixRoutesOptions,
	type ClavixStepUp,
	clavixRoutes,
} from './client';
export type { ClavixLanding, LandingOptions } from './landing';
export {
	type ClavixMessages,
	clavixMessages,
	clavixNoticeText,
} from './messages';
export {
	CLAVIX_PARAMS,
	type ClavixNotice,
	type ClavixTone,
	clavixNoticeOf,
	clavixToneOf,
} from './notice';
export {
	CLAVIX_REFUSALS,
	type ClavixRefusal,
	clavixRefusalOf,
	isSupportReference,
	needsReference,
	supportReference,
} from './refusal';
export type { ClavixRelay } from './relay';
export { isExpiredAnswer, SessionExpired } from './send';
export { appendSetCookies } from './state';
export {
	CLAVIX_STEP_UP_PARAMS,
	type ClavixStepUpUrlOptions,
	clavixStepUpUrl,
} from './step-up';
