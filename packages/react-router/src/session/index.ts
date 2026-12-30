/**
 * `@softistx/alxia-react-router/session`: the session of a BFF, the app that renders
 * pages over a GraphQL API and keeps the API's session token in its own
 * cookie. The subpath may import `react-router` and `/errors`' files,
 * nothing else.
 */
export {
	CHALLENGE_OVER,
	INVALID_CODE,
	MAIL_THROTTLED,
	UNAUTHENTICATED,
} from './codes';
export {
	type ChallengeCookies,
	type CookieSession,
	type NoChallengeCookies,
	type SessionCookies,
	type SessionCookiesBase,
	type SessionCookiesOptions,
	type SessionCookiesWithoutChallengeOptions,
	sessionCookies,
} from './cookies';
export type {
	SecondFactorSteps,
	SignInFlow,
	SignInFlowBase,
	SignInFlowOptions,
	SignInFlowWithoutSecondFactorOptions,
} from './flow-types';
export { handingOver, handOver } from './link-json';
export { TOKEN_PAGE_HEADERS } from './link-token';
export type {
	AuthLinks,
	AuthLinksCodes,
	AuthLinksOptions,
	LinkStayed,
	RequestLinkAnswer,
	SpendOptions,
	Spent,
	SpentRefusal,
} from './link-types';
export { authLinks } from './links';
export {
	readCookie,
	type SameSite,
	type SerializeOptions,
	secondsUntil,
	serializeCookie,
} from './serialize';
export { signInFlow } from './sign-in';
export {
	type SignedSession,
	type SignedSessionOptions,
	signedSession,
} from './signed';
export {
	type SocialArgs,
	type SocialCompleteInput,
	type SocialFlowCookie,
	type SocialFlowKind,
	type SocialOutcome,
	type SocialRoutes,
	type SocialRoutesOptions,
	type SocialStart,
	type SocialStartContext,
	socialRoutes,
} from './social';
export type {
	SignInAnswer,
	SignInCodes,
	SignInFormError,
	SignInOwnFields,
	SignInRefusal,
	SignInStayed,
	SignInStepOptions,
} from './step-types';
export { stepUpSteps } from './step-up';
export { STEP_UP_OVER, STEP_UP_REQUIRED } from './step-up-codes';
export type {
	StepUpCall,
	StepUpCodes,
	StepUpRun,
	StepUpSignIn,
	StepUpStayed,
	StepUpSteps,
	StepUpStepsOptions,
} from './step-up-types';
export {
	createSignInThrottle,
	type SignInThrottle,
	type SignInThrottleOptions,
	type VerifyResult,
} from './throttle';
