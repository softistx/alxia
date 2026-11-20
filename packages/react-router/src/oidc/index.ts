/**
 * `@softistx/alxia-react-router/oidc`: a BFF as the relying party of an external
 * OpenID Connect issuer (authorization code + PKCE, id token validation,
 * a sealed token cookie, refresh, RP-initiated logout). It imports
 * `react-router`, `/session`'s cookie helpers and `jose` (an optional peer),
 * nothing else.
 */

export {
	type DpopAlgorithm,
	type DpopBinding,
	type DpopKey,
	type DpopProofInput,
	generateDpopKey,
	signDpopProof,
} from './dpop';
export { OidcError, type OidcErrorCode } from './errors';
export {
	type OidcClient,
	type OidcOptions,
	type OidcUser,
	oidcClient,
} from './oidc';
