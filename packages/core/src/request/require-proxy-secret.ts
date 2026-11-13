/**
 * `requireProxySecret({ paths, secret })`: paths an API serves to its own
 * relay alone (a UI host's backend-for-frontend), refused to any request
 * that does not carry the relay's shared secret.
 */
import { defineMiddleware } from '../app/define-middleware';
import { markFactory } from '../app/factory';
import { matches, prefixPath, type ScopePath } from '../app/scope-path';
import { errorFormat } from '../app/served';
import type { Empty } from '../app/types/common';
import type { Middleware } from '../app/types/middleware';
import { PROBLEM, problemOf } from '../errors/problems';
import { toResponse } from '../reply/reply';
import { type ProxySecret, secretOf } from './proxy-secret';

const WHO = 'requireProxySecret';

export interface RequireProxySecretOptions {
	/**
	 * The paths only the relay reaches, such as `MCP_RELAY_PATHS`. Each
	 * covers itself and every path under it, segment by segment (`/mcp`
	 * covers `/mcp/` and `/mcp/x`, not `/mcpx`), read as the router reads
	 * a path: decoded, empty segments collapsed, without case.
	 */
	readonly paths: readonly `/${string}`[];
	/**
	 * The header the relay sets and its value, 16 characters or more (a list
	 * accepts each during a rotation), checked when the middleware is made:
	 * an empty or unset value throws, so the check is never off by accident.
	 */
	readonly secret: ProxySecret;
}

/** What `requireProxySecret()` makes: a middleware that adds nothing to the context. */
export type RequireProxySecretMiddleware = Middleware<
	Empty,
	Response | Promise<Response>
>;

function pathsOf(paths: unknown): ScopePath[] {
	if (!Array.isArray(paths) || paths.length === 0)
		throw new TypeError(
			`${WHO}: paths must be a non-empty list of paths, such as MCP_RELAY_PATHS`,
		);
	return paths.map((path: unknown) => {
		if (
			typeof path !== 'string' ||
			!path.startsWith('/') ||
			path === '/' ||
			path.endsWith('/') ||
			path.includes('//') ||
			/[:*?#%]/.test(path)
		)
			throw new TypeError(
				`${WHO}: each path is a literal path such as "/mcp", not ${JSON.stringify(path)}`,
			);
		return prefixPath(path);
	});
}

/** The 403 of a request without the secret, in the serving app's format. */
function refusal(ctx: { readonly url: URL }): Response {
	if (errorFormat(ctx) === 'json') {
		return toResponse(403, { error: 'proxy_secret_required' }, new Headers());
	}
	const body = problemOf(ctx, {
		status: 403,
		detail: 'This path is reached through the application only',
		code: 'proxy_secret_required',
	});
	return toResponse(403, body, new Headers({ 'content-type': PROBLEM }));
}

/**
 * Refuses the requests to `paths` that do not carry `secret.header` set to
 * `secret.value` (SHA-256 digests compared with `timingSafeEqual`, every
 * accepted value compared), with a 403 `{ error: 'proxy_secret_required' }`
 * (a problem with `code: 'proxy_secret_required'` under `errors: 'problem'`);
 * every other path goes on. A
 * missing header and a wrong value get the same answer. Give it to `use`
 * before the routes it guards: it runs on every request no route matches
 * and on the routes declared after it, never on one declared before it.
 *
 * Without a secret (development), leave the middleware out rather than
 * passing an empty value, which throws.
 *
 * ```ts
 * const secret = { header: 'x-app-proxy-secret', value: env.API_PROXY_SECRET };
 * app.use(requireProxySecret({ paths: MCP_RELAY_PATHS, secret }));
 * ```
 */
export function requireProxySecret(
	options: RequireProxySecretOptions,
): RequireProxySecretMiddleware {
	if (typeof options !== 'object' || options === null)
		throw new TypeError(`${WHO}: options must be { paths, secret }`);
	const guarded = pathsOf(options.paths);
	const reader = secretOf(options.secret, WHO, 'x-forwarded-for');
	return defineMiddleware(function requireProxySecret(ctx, next) {
		const { pathname } = ctx.url;
		if (!guarded.some((path) => matches(path, pathname))) return next();
		return reader.judge(ctx.request.headers) === 'right'
			? next()
			: refusal(ctx);
	}) as RequireProxySecretMiddleware;
}

markFactory(requireProxySecret);
