import {
	check,
	defineMiddleware,
	type Empty,
	type InferOutput,
	type Middleware,
	markFactory,
	type Next,
	type Reply,
	type StandardSchemaV1,
	settle,
	withHeaders,
} from '@softistx/alxia';
import type { JwtClaims, Verifier } from '../jwt';
import {
	type AuthenticationRequirement,
	requireAuthentication,
} from '../step-up';
import type { BearerExtension } from './extension';
import {
	refuse,
	type UnauthorizedBody,
	type UnauthorizedProblem,
} from './refuse';

export type {
	BearerAccepted,
	BearerExtension,
	BearerRefusal,
} from './extension';
export type { UnauthorizedBody, UnauthorizedProblem } from './refuse';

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
		let found: { token: string; scheme: string } | undefined;
		const bare = header?.match(/^Bearer\s+(.+)$/i)?.[1];
		if (bare !== undefined) found = { token: bare, scheme: 'Bearer' };
		if (found === undefined && extras.size > 0) {
			const [, name, value] = header?.match(/^(\S+)\s+(\S+)$/) ?? [];
			const known =
				name === undefined ? undefined : extras.get(name.toLowerCase());
			if (known !== undefined && value !== undefined) {
				found = { token: value, scheme: known };
			}
		}
		// a header naming a known scheme that did not parse is refused, never
		// replaced by the cookie
		if (found === undefined && header !== null) {
			const first = header.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
			if (first === 'bearer' || extras.has(first)) {
				return refuse(ctx, extension, 'missing');
			}
		}
		let from: 'headers' | 'cookies' = 'headers';
		if (found === undefined && options.cookie !== undefined) {
			const cookies = new Bun.CookieMap(request.headers.get('cookie') ?? '');
			const value = cookies.get(options.cookie) ?? undefined;
			if (value !== undefined) found = { token: value, scheme: 'cookie' };
			from = 'cookies';
		}
		if (found === undefined) return refuse(ctx, extension, 'missing');
		const { token, scheme } = found;
		const verified = await options.jwt.verify(token);
		if (!verified.ok)
			return refuse(ctx, extension, verified.reason, { scheme });
		const outcome = await extension?.bound({
			request,
			token,
			scheme,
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
			}) as typeof response; // '~next' is a type-only brand: the response, even one withHeaders rebuilt, is the Next at runtime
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

markFactory(bearer);
