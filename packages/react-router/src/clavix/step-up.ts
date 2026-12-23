import type { OidcSignInOptions } from '../oidc';
import { CLAVIX_STEP_UP_PARAMS } from '../session/model/clavix-step-up-url';
import type { ClavixStepUp } from './types';

export {
	CLAVIX_STEP_UP_PARAMS,
	type ClavixStepUpUrlOptions,
	clavixStepUpUrl,
} from '../session/model/clavix-step-up-url';

/**
 * What the start route adds to the sign-in: the allow-listed `acr_values` when the request
 * asks for a step-up and the app set `stepUp`; `prompt=login` when the app forces it, or the
 * request asks for it on a step-up. Never anything from the URL but these two flags.
 */
export function stepUpOf(
	stepUp: ClavixStepUp | undefined,
	request: Request,
): OidcSignInOptions | undefined {
	if (!stepUp || stepUp.acrValues.length === 0) return undefined;
	const query = new URL(request.url).searchParams;
	if (query.get(CLAVIX_STEP_UP_PARAMS.stepUp) !== '1') return undefined;
	const login =
		stepUp.prompt === 'login' ||
		query.get(CLAVIX_STEP_UP_PARAMS.prompt) === 'login';
	return {
		acrValues: stepUp.acrValues,
		...(login && { prompt: 'login' }),
	};
}
