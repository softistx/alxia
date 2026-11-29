import { ISSUER, type State } from './state';

/** The discovery document the state describes. */
export const discovery = (state: State) =>
	Response.json({
		issuer: ISSUER,
		authorization_endpoint: `${ISSUER}/authorize`,
		token_endpoint: `${ISSUER}/token`,
		jwks_uri: `${ISSUER}/jwks`,
		...(state.endSession && { end_session_endpoint: `${ISSUER}/logout` }),
		...(state.revocation && { revocation_endpoint: `${ISSUER}/revoke` }),
		...(state.parEndpoint && {
			pushed_authorization_request_endpoint: `${ISSUER}/par`,
		}),
		require_pushed_authorization_requests: state.requirePar,
		dpop_signing_alg_values_supported: ['ES256', 'EdDSA'],
	});
