import {
	type BaseContext,
	errorFormat,
	type Problem,
	problem,
	problemOf,
	type Reply,
	type ValidationIssue,
} from '@softistx/alxia';
import type { BearerExtension, CoreReason } from './extension';

/** The body of the 401. */
export interface UnauthorizedBody<Extra extends string = never> {
	readonly error: 'unauthorized';
	readonly reason: CoreReason | Extra;
	readonly issues?: readonly ValidationIssue[];
}

/**
 * The 401 under `alxia({ errors: 'problem' })`: an RFC 9457 problem sent
 * as `application/problem+json`, `reason` and `issues` its extensions.
 */
export type UnauthorizedProblem<Extra extends string = never> = Problem<
	401,
	Omit<UnauthorizedBody<Extra>, 'error'>
>;

/** The body of the 503: the issuer's signing keys cannot be had, the token was not judged. */
export interface UnavailableBody {
	readonly error: 'unavailable';
	readonly reason: 'keys_unavailable';
}

/** The 503 under `alxia({ errors: 'problem' })`. */
export type UnavailableProblem = Problem<503, Omit<UnavailableBody, 'error'>>;

/**
 * The 503 for `keys_unavailable`: the issuer's keys could not be fetched, so
 * the token was not judged. It is the service failing, not the caller's
 * session (a 401 reads as an expired one), hence no challenge.
 */
export function unavailable(
	ctx: BaseContext,
): Reply<503, UnavailableBody | UnavailableProblem> {
	const why = { reason: 'keys_unavailable' } as const;
	if (errorFormat(ctx) === 'problem') {
		return problem(
			problemOf(ctx, {
				status: 503,
				detail: "The issuer's signing keys are unavailable",
				...why,
			}),
		);
	}
	return ctx.reply(503, { error: 'unavailable', ...why });
}

/** The 401, with its challenge, in the format of the app that serves the request. */
export function refuse<Extra extends string>(
	ctx: BaseContext,
	extension: BearerExtension<Extra> | undefined,
	reason: CoreReason | Extra,
	extra: {
		readonly scheme?: string | undefined;
		readonly issues?: readonly ValidationIssue[] | undefined;
		readonly headers?: Readonly<Record<string, string>> | undefined;
	} = {},
): Reply<401, UnauthorizedBody<Extra> | UnauthorizedProblem<Extra>> {
	// RFC 6750 section 3.1: a refused token is `invalid_token`, no token is a bare challenge.
	const challenge = {
		headers: {
			'www-authenticate':
				extension?.challenge(reason, extra.scheme) ??
				(reason === 'missing' ? 'Bearer' : 'Bearer error="invalid_token"'),
			...extra.headers,
		},
	};
	const why =
		extra.issues === undefined ? { reason } : { reason, issues: extra.issues };
	if (errorFormat(ctx) === 'problem') {
		const detail =
			reason === 'missing'
				? 'The request carries no bearer token'
				: `The bearer token is refused: ${reason}`;
		return problem(problemOf(ctx, { status: 401, detail, ...why }), challenge);
	}
	return ctx.reply(401, { error: 'unauthorized', ...why }, challenge);
}
