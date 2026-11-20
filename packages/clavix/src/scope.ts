import {
	defineMiddleware,
	errorFormat,
	type Middleware,
	markFactory,
	type Next,
	type Problem,
	problem,
	problemOf,
	type Reply,
} from '@softistx/alxia';

/** The body of the 403. */
export interface InsufficientScopeBody {
	readonly error: 'forbidden';
	readonly reason: 'insufficient_scope';
	/** The scopes the route needs, space-separated. */
	readonly scope: string;
}

/** The 403 under `alxia({ errors: 'problem' })`: `reason` and `scope` are its extensions. */
export type InsufficientScopeProblem = Problem<
	403,
	Omit<InsufficientScopeBody, 'error'>
>;

/**
 * What `requireScope()` makes: it reads the `user` that `bearer()` gives and
 * lets the request on, or answers the 403.
 */
export type RequireScope = Middleware<
	{ user: { readonly scopes: readonly string[] } },
	Promise<
		Reply<403, InsufficientScopeBody | InsufficientScopeProblem> | Next<object>
	>
>;

/**
 * A guard after `bearer()`: the token must carry every one of `scopes`, or a
 * 403 whose `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`
 * names them (RFC 6750 section 3.1).
 *
 * ```ts
 * app.use(auth.bearer()).get('/invoices', requireScope('invoices:read'), ({ user, reply }) => …)
 * ```
 */
export function requireScope(...scopes: readonly string[]): RequireScope {
	if (
		scopes.length === 0 ||
		scopes.some((s) => !/^[\x21\x23-\x5B\x5D-\x7E]+$/.test(s))
	) {
		throw new TypeError(
			'requireScope: give scopes, each a non-empty token without spaces or quotes',
		);
	}
	const scope = scopes.join(' ');
	const challenge = {
		headers: {
			'www-authenticate': `Bearer error="insufficient_scope", scope="${scope}"`,
		},
	};
	return defineMiddleware<{ user: { readonly scopes: readonly string[] } }>()(
		async function requireScope(ctx, next) {
			if (scopes.every((s) => ctx.user.scopes.includes(s))) return next();
			const why = { reason: 'insufficient_scope', scope } as const;
			if (errorFormat(ctx) === 'problem') {
				return problem(
					problemOf(ctx, {
						status: 403,
						detail: `The access token lacks the scope: ${scope}`,
						...why,
					}),
					challenge,
				);
			}
			return ctx.reply(403, { error: 'forbidden', ...why }, challenge);
		},
	) as RequireScope;
}

markFactory(requireScope);
