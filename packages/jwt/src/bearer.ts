import {
	type BaseContext,
	check,
	defineMiddleware,
	type Empty,
	errorFormat,
	type InferOutput,
	type Middleware,
	markFactory,
	type Next,
	type Problem,
	problem,
	problemOf,
	type Reply,
	type StandardSchemaV1,
	settle,
	type ValidationIssue,
	withHeaders,
} from '@softistx/alxia';
import type { JwtClaims, Verifier, VerifyResult } from './jwt';
import {
	type AuthenticationRequirement,
	requireAuthentication,
} from './step-up';

/** Why a refused token fails: what `verify` says, `missing`, `claims`, and the step-up reason. */
type CoreReason =
	| 'missing'
	| Exclude<VerifyResult, { ok: true }>['reason']
	| 'claims'
	| 'insufficient_user_authentication';

/** What an extension's `bound` step answers to refuse a verified token. */
export interface BearerRefusal<Extra extends string = string> {
	readonly reason: Extra;
	/** Added to the 401 (a `DPoP-Nonce`, say). */
	readonly headers?: Readonly<Record<string, string>>;
}

/** What an extension's `bound` step answers to let the request on, adding headers to its response. */
export interface BearerAccepted {
	/** Added to the response of the route (a fresh `DPoP-Nonce`, say). */
	readonly headers: Readonly<Record<string, string>>;
}

/**
 * Lets a layer above add an authorization scheme to `bearer()` (DPoP, RFC
 * 9449) without copying the guard: its tokens are read like bearer tokens,
 * checked once verified, and its refusals are worded by its own challenge.
 */
export interface BearerExtension<Extra extends string = never> {
	/** Authorization schemes read as a token beside `Bearer`, compared without case (`['DPoP']`). */
	readonly schemes: readonly string[];
	/**
	 * Runs once the token verified, before the schema: `undefined` lets the
	 * request on, `{ headers }` lets it on and adds them to the response, a
	 * refusal answers the 401 with its `reason` (and headers).
	 * `scheme` is `Bearer`, one of `schemes` as written there, or `cookie`.
	 */
	bound(input: {
		readonly request: Request;
		readonly token: string;
		readonly scheme: string;
		readonly claims: JwtClaims;
	}):
		| Promise<BearerRefusal<Extra> | BearerAccepted | undefined>
		| BearerRefusal<Extra>
		| BearerAccepted
		| undefined;
	/**
	 * The `WWW-Authenticate` value of a refusal, or `undefined` for the default
	 * (`Bearer`, or `Bearer error="invalid_token"`). `scheme` is the one the
	 * request used, when it sent a token.
	 */
	challenge(
		reason: CoreReason | Extra,
		scheme: string | undefined,
	): string | undefined;
}

export interface BearerOptions<
	Schema extends StandardSchemaV1 | undefined,
	Extra extends string = never,
> {
	readonly jwt: Verifier;
	/** Checks the claims: what the routes behind the guard read as `user`. */
	readonly schema?: Schema;
	/** Reads the token from this cookie when no `Authorization` header carries one. */
	readonly cookie?: string;
	/**
	 * What every request behind the guard needs of the user's authentication
	 * (RFC 9470): a token that falls short gets the 401
	 * `insufficient_user_authentication` challenge, with `acr_values` and
	 * `max_age`. For one operation, use `requireAuthentication` in its route.
	 */
	readonly authentication?: AuthenticationRequirement;
	/** An extra scheme, its post-verification step and its challenges: see `BearerExtension`. */
	readonly extension?: BearerExtension<Extra>;
}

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

type User<Schema> = Schema extends StandardSchemaV1
	? InferOutput<Schema>
	: JwtClaims;

/**
 * What `bearer()` makes: a middleware that gives `user`, or answers the 401.
 */
export type Bearer<
	Schema extends StandardSchemaV1 | undefined = undefined,
	Extra extends string = never,
> = Middleware<
	Empty,
	Promise<
		| Reply<401, UnauthorizedBody<Extra> | UnauthorizedProblem<Extra>>
		| Next<{ user: User<Schema> }>
	>
>;

/**
 * A guard, as a middleware: every request it runs on needs a valid token —
 * `Authorization: Bearer <token>`, or a cookie — and the routes declared
 * after it read its claims, checked by `schema`, as `user`. Without one, a
 * 401, which is part of each such route's type: `UnauthorizedBody`, or
 * `UnauthorizedProblem` under `alxia({ errors: 'problem' })`. Given to
 * `app.use`, a request no route matches is refused too, before its 404.
 *
 * ```ts
 * app.use(bearer({ jwt, schema: z.object({ sub: z.string(), role: z.enum(['admin', 'user']) }) }))
 *    .get('/me', ({ user, reply }) => reply(200, user));
 * ```
 */
export function bearer<
	Schema extends StandardSchemaV1 | undefined = undefined,
	Extra extends string = never,
>(options: BearerOptions<Schema, Extra>): NoInfer<Bearer<Schema, Extra>> {
	const extension = options.extension;
	const extras = new Map(
		(extension?.schemes ?? []).map((name) => [name.toLowerCase(), name]),
	);
	return defineMiddleware(async function bearer(ctx, next) {
		const { request } = ctx;
		const header = request.headers.get('authorization');
		let token = header?.match(/^Bearer\s+(.+)$/i)?.[1];
		let scheme: string | undefined = token === undefined ? undefined : 'Bearer';
		if (token === undefined && extras.size > 0) {
			const [, name, value] = header?.match(/^(\S+)\s+(\S+)$/) ?? [];
			const known =
				name === undefined ? undefined : extras.get(name.toLowerCase());
			if (known !== undefined) {
				token = value;
				scheme = known;
			}
		}
		let from: 'headers' | 'cookies' = 'headers';
		if (token === undefined && options.cookie !== undefined) {
			const cookies = new Bun.CookieMap(request.headers.get('cookie') ?? '');
			token = cookies.get(options.cookie) ?? undefined;
			scheme = token === undefined ? undefined : 'cookie';
			from = 'cookies';
		}
		if (token === undefined) return refuse(ctx, extension, 'missing');
		const verified = await options.jwt.verify(token);
		if (!verified.ok)
			return refuse(ctx, extension, verified.reason, { scheme });
		const outcome = await extension?.bound({
			request,
			token,
			scheme: scheme as string,
			claims: verified.claims,
		});
		if (outcome !== undefined && 'reason' in outcome) {
			return refuse(ctx, extension, outcome.reason, {
				scheme,
				headers: outcome.headers,
			});
		}
		const added = outcome?.headers;
		if (options.authentication !== undefined) {
			const stepUp = requireAuthentication(
				ctx,
				verified.claims,
				options.authentication,
			);
			if (stepUp !== undefined) return stepUp;
		}
		const proceed = async (user: User<Schema>) => {
			if (added === undefined) return next({ user });
			const response = await settle(ctx, next({ user }));
			return withHeaders(response, (headers) => {
				for (const [name, value] of Object.entries(added)) {
					headers.set(name, value);
				}
			}) as typeof response;
		};
		if (options.schema === undefined) {
			return proceed(verified.claims as User<Schema>);
		}
		const checked = await check(options.schema, verified.claims, from);
		if (!checked.ok)
			return refuse(ctx, extension, 'claims', {
				scheme,
				issues: checked.issues,
			});
		return proceed(checked.value as User<Schema>);
	});
}

/** The 401, with its challenge, in the format of the app that serves the request. */
function refuse<Extra extends string>(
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

markFactory(bearer);
