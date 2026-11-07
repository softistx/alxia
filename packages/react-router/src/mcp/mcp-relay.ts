import type { Alxia, Empty } from '@alxia/core';
import { relayMiddleware } from './relay';

/** The most bytes of a request body on `/mcp`. */
const MCP_BODY_LIMIT = 256 * 1024;
/** The most bytes of a request body on the OAuth endpoints. */
const OAUTH_BODY_LIMIT = 64 * 1024;
/** Milliseconds the API has to send its response's headers. */
const TIMEOUT = 60_000;

export interface McpRelayOptions {
	/** The API's origin, an absolute `http://` or `https://` URL. */
	readonly api: string | URL;
	/**
	 * The header the API checks to trust the forwarded client address, and
	 * its secret. Set on every relayed request, over any value the client
	 * sent.
	 */
	readonly secret: { readonly header: string; readonly value: string };
	/** Milliseconds the API has to send its response's headers: 60 000 by default; past it, a 504. */
	readonly timeout?: number;
}

/**
 * A `beforeAll` plugin relaying `/mcp`, `/oauth/authorize`, `/oauth/token`,
 * `/oauth/register`, `/oauth/revoke`, `/.well-known/oauth-authorization-server`
 * and `/.well-known/oauth-protected-resource/mcp` to the API. `/oauth/consent`
 * and every other path fall through to the app.
 *
 * Authorization, Origin, the method and the body go unchanged; the Cookie
 * never goes, and no session Bearer is added. `X-Forwarded-For` is the
 * client address the app resolved, never appended to a client's copy.
 * Bodies over 256 KiB on `/mcp` and 64 KiB on `/oauth/*` are refused with a
 * 413. The response keeps its status, its streamed body, `WWW-Authenticate`
 * and `Retry-After`; its `Set-Cookie` is dropped and a restrictive
 * `Content-Security-Policy` and `X-Content-Type-Options: nosniff` are set.
 *
 * ```ts
 * createServer({
 *   beforeAll: (app) =>
 *     app.plugin(mcpRelay({ api: env.API_ORIGIN, secret: { header: 'x-proxy-secret', value: env.API_PROXY_SECRET } })),
 * });
 * ```
 */
export function mcpRelay(options: McpRelayOptions) {
	const timeout = options.timeout ?? TIMEOUT;
	const oauth = ['authorize', 'token', 'register', 'revoke'] as const;
	const middleware = relayMiddleware({
		api: options.api,
		secret: options.secret,
		timeout,
		routes: [
			{ path: '/mcp', bodyLimit: MCP_BODY_LIMIT },
			{
				path: '/.well-known/oauth-authorization-server',
				bodyLimit: OAUTH_BODY_LIMIT,
			},
			{
				path: '/.well-known/oauth-protected-resource/mcp',
				bodyLimit: OAUTH_BODY_LIMIT,
			},
			...oauth.map((name) => ({
				path: `/oauth/${name}` as const,
				bodyLimit: OAUTH_BODY_LIMIT,
			})),
		],
		response: (headers) => {
			headers.set(
				'content-security-policy',
				"default-src 'none'; frame-ancestors 'none'",
			);
			headers.set('x-content-type-options', 'nosniff');
		},
	});
	return <App extends Alxia<Empty, ''>>(app: App): App =>
		app.use(middleware) as unknown as App;
}
