/**
 * The forwarding core of a BFF relay: exact paths of the app's own origin
 * sent to the API with `@softistx/alxia-proxy`, the client's cookies never sent, the
 * client address and the shared secret set rather than appended. Internal:
 * `/mcp` is its first user and a media relay can share it, passing the
 * `request` edit that adds what it needs (a session Bearer), which this
 * core never adds.
 */
import type { Middleware } from '@softistx/alxia';
import { type ProxyContext, proxy } from '@softistx/alxia-proxy';

/** The most bytes a body may hold on a relayed path, 413 above. */
export interface RelayRoute {
	readonly path: `/${string}`;
	readonly bodyLimit: number;
}

export interface RelayOptions {
	/** The API's origin, an absolute `http://` or `https://` URL. */
	readonly api: string | URL;
	/** The paths relayed, each with its body limit. Any other path falls through. */
	readonly routes: readonly RelayRoute[];
	/** The header the API checks, and its value: set on every relayed request, over any client copy. */
	readonly secret: { readonly header: string; readonly value: string };
	/** Milliseconds the API has to send its response's headers. */
	readonly timeout: number;
	/** Edits the headers the API receives, after the core's own (cookie removed, address and secret set). */
	readonly request?: (headers: Headers, ctx: ProxyContext) => void;
	/** Edits the headers the client receives. */
	readonly response?: (headers: Headers, ctx: ProxyContext) => void;
}

/**
 * A middleware relaying the paths of `options.routes`, exactly, whatever
 * the method, and calling `next` for every other request.
 */
export function relayMiddleware(options: RelayOptions): Middleware {
	const { header, value } = options.secret;
	const byPath = new Map<string, Middleware>();
	for (const route of options.routes) {
		const forward = proxy(options.api, {
			timeout: options.timeout,
			bodyLimit: route.bodyLimit,
			headers: {
				request: (headers, ctx) => {
					headers.delete('cookie');
					// The proxy appends to X-Forwarded-For; the API keys its limits on
					// the left-most entry, which the client would then choose.
					if (ctx.ip === undefined || ctx.ip === '') {
						headers.delete('x-forwarded-for');
					} else headers.set('x-forwarded-for', ctx.ip);
					// Other client-address headers a client could choose.
					headers.delete('forwarded');
					headers.delete('x-real-ip');
					headers.set(header, value);
					options.request?.(headers, ctx);
				},
				response: (headers, ctx) => {
					headers.delete('set-cookie');
					options.response?.(headers, ctx);
				},
			},
		});
		byPath.set(route.path, forward as unknown as Middleware);
	}
	return ((ctx, next) => {
		const forward = byPath.get(ctx.url.pathname);
		return forward === undefined ? next() : forward(ctx, next);
	}) as Middleware;
}
