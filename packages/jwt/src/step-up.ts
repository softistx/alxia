import {
	type BaseContext,
	errorFormat,
	type Problem,
	problem,
	problemOf,
	type Reply,
} from '@softistx/alxia';
import type { JwtClaims } from './jwt';

/**
 * What an operation asks of the user's authentication (RFC 9470): a level
 * of assurance, and how recent it is.
 */
export interface AuthenticationRequirement {
	/** The accepted `acr` values, in order of preference. */
	readonly acr?: string | readonly string[];
	/** The most seconds that may have passed since `auth_time`. */
	readonly maxAge?: number;
	/**
	 * The issuer's `acr` values from the weakest to the strongest. With it,
	 * an `acr` ranked at least as high as the lowest accepted one passes;
	 * without it, `acr` must be one of the accepted values. A value the
	 * order does not list never outranks another.
	 */
	readonly acrOrder?: readonly string[];
}

/** The body of the step-up 401: no claim, no value, only the reason. */
export interface StepUpBody {
	readonly error: 'unauthorized';
	readonly reason: 'insufficient_user_authentication';
}

/** The step-up 401 under `alxia({ errors: 'problem' })`. */
export type StepUpProblem = Problem<
	401,
	{ readonly reason: 'insufficient_user_authentication' }
>;

const DESCRIPTION = 'A stronger or more recent authentication is required';

/**
 * Whether the claims of a verified token meet `requirement`: `acr` among the
 * accepted values (or ranked at least as high by `acrOrder`), and
 * `auth_time` no older than `maxAge` seconds. A requirement a token cannot
 * show (no `acr`, no `auth_time`) is not met.
 */
export function checkAuthentication(
	claims: JwtClaims,
	requirement: AuthenticationRequirement,
): boolean {
	const accepted = acceptedOf(requirement);
	if (accepted.length > 0) {
		const acr = claims['acr'];
		if (typeof acr !== 'string') return false;
		if (!accepted.includes(acr)) {
			const order = requirement.acrOrder;
			if (order === undefined) return false;
			const have = order.indexOf(acr);
			const ranks = accepted
				.map((value) => order.indexOf(value))
				.filter((rank) => rank >= 0);
			if (have < 0 || ranks.length === 0 || have < Math.min(...ranks)) {
				return false;
			}
		}
	}
	if (requirement.maxAge !== undefined) {
		const authTime = claims['auth_time'];
		if (typeof authTime !== 'number') return false;
		if (Math.floor(Date.now() / 1000) - authTime > requirement.maxAge) {
			return false;
		}
	}
	return true;
}

/**
 * `undefined` when the caller's authentication meets `requirement`, else
 * the RFC 9470 answer to return from the route: a 401 with
 * `WWW-Authenticate: Bearer error="insufficient_user_authentication", …,
 * acr_values="…", max_age=N`, in the format of the app (a problem under
 * `alxia({ errors: 'problem' })`). The body carries only the reason.
 *
 * ```ts
 * .post('/pay', (ctx) =>
 * 	requireAuthentication(ctx, ctx.user, { acr: 'mfa', maxAge: 300 }) ?? ctx.reply(200))
 * ```
 */
export function requireAuthentication(
	ctx: BaseContext,
	claims: JwtClaims,
	requirement: AuthenticationRequirement,
): Reply<401, StepUpBody | StepUpProblem> | undefined {
	if (checkAuthentication(claims, requirement)) return undefined;
	const accepted = acceptedOf(requirement);
	const params = [
		'error="insufficient_user_authentication"',
		`error_description="${DESCRIPTION}"`,
		...(accepted.length > 0 ? [`acr_values="${accepted.join(' ')}"`] : []),
		...(requirement.maxAge === undefined
			? []
			: [`max_age=${Math.max(0, Math.floor(requirement.maxAge))}`]),
	];
	const challenge = {
		headers: { 'www-authenticate': `Bearer ${params.join(', ')}` },
	};
	const reason = 'insufficient_user_authentication' as const;
	if (errorFormat(ctx) === 'problem') {
		return problem(
			problemOf(ctx, { status: 401, detail: DESCRIPTION, reason }),
			challenge,
		);
	}
	return ctx.reply(401, { error: 'unauthorized', reason }, challenge);
}

function acceptedOf(requirement: AuthenticationRequirement): readonly string[] {
	const { acr } = requirement;
	if (acr === undefined) return [];
	return typeof acr === 'string' ? [acr] : acr;
}
