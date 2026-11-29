import type { JwtClaims } from './jwt';
import type { Reason } from './token';

const isString = (value: unknown): value is string =>
	typeof value === 'string' && value !== '';

const isStrings = (value: unknown): boolean =>
	Array.isArray(value) && value.every((item) => typeof item === 'string');

/** `typ` of an RFC 9068 access token: `at+jwt`, or `application/at+jwt`, in any case (RFC 7515, 4.1.9). */
const isAccessTokenType = (typ: unknown): boolean => {
	if (typeof typ !== 'string') return false;
	const lower = typ.toLowerCase();
	return lower === 'at+jwt' || lower === 'application/at+jwt';
};

/**
 * Why a token is no RFC 9068 access token, or `undefined` when it is one:
 * `type` for a header `typ` that is not `at+jwt` (an id token's `JWT`
 * included), `malformed` for a missing or ill-typed required claim
 * (`iss`, `aud`, `exp`, `iat`, `sub`, `client_id`, `jti`) or a `scope`,
 * `roles`, `permissions` or `cnf` of another shape than the profile gives.
 */
export function checkProfile(
	header: Readonly<Record<string, unknown>>,
	claims: JwtClaims,
): Reason | undefined {
	if (!isAccessTokenType(header['typ'])) return 'type';
	const audience = claims.aud;
	const audienceFits = Array.isArray(audience)
		? audience.length > 0 && audience.every(isString)
		: isString(audience);
	if (
		!isString(claims.iss) ||
		!audienceFits ||
		typeof claims.exp !== 'number' ||
		typeof claims.iat !== 'number' ||
		!isString(claims.sub) ||
		!isString(claims['client_id']) ||
		!isString(claims.jti)
	) {
		return 'malformed';
	}
	const { scope, roles, permissions, cnf } = claims;
	if (
		(scope !== undefined && typeof scope !== 'string') ||
		(roles !== undefined && !isStrings(roles)) ||
		(permissions !== undefined && !isStrings(permissions)) ||
		(cnf !== undefined &&
			(cnf === null || typeof cnf !== 'object' || Array.isArray(cnf))) ||
		// a `jkt` that is not a thumbprint string is a binding nobody can check: fail closed
		(cnf !== undefined && 'jkt' in cnf && !isString(cnf['jkt']))
	) {
		return 'malformed';
	}
	return undefined;
}
