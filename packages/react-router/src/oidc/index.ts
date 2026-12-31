/**
 * `@softistx/alxia-react-router/oidc`: a BFF as the relying party of an external
 * OpenID Connect issuer (authorization code + PKCE, id token validation,
 * a sealed token cookie, refresh, RP-initiated logout). It imports
 * `react-router`, `/session`'s cookie helpers and `jose` (an optional peer),
 * nothing else.
 */

export { type OidcClient, oidcClient } from './client';
export {
	type DpopAlgorithm,
	type DpopBinding,
	type DpopKey,
	type DpopProofInput,
	generateDpopKey,
	signDpopProof,
} from './dpop';
export {
	type DpopFetch,
	type DpopFetchOptions,
	type DpopRefresher,
	dpopFetch,
} from './dpop-fetch';
export {
	OidcEnvError,
	type OidcEnvOptions,
	type OidcEnvSource,
	oidcFromEnv,
} from './env';
export { OidcError, type OidcErrorCode } from './errors';
export type { SignInLimit, SignInStep, SignInVerdict } from './limit';
export type { RefreshOptions } from './refresh';
export {
	type CallbackRouteOptions,
	callbackRoute,
	type SignInRouteOptions,
	type SignOutRouteOptions,
	signInRoute,
	signOutRoute,
} from './routes';
export type { SessionCall, SessionLimit } from './session-limit';
export type {
	OidcCallbackOptions,
	OidcOptions,
	OidcSignInOptions,
	OidcUser,
} from './types';
