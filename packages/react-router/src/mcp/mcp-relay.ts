import {
	type Alxia,
	type Empty,
	MCP_RELAY_PATHS,
	originalUrl,
} from '@softistx/alxia';
import {
	CONSENT_PATH,
	consentBindingCookie,
	consentRequestOf,
} from '../oauth/binding';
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
	 * The header the API checks to trust the forwarded client address and to
	 * accept the relayed paths (`requireProxySecret` of `@softistx/alxia`), and
	 * its secret. Set on every relayed request, over any value the client
	 * sent.
	 */
	readonly secret: { readonly header: string; readonly value: string };
	/** Milliseconds the API has to send its response's headers: 60 000 by default; past it, a 504. */
	readonly timeout?: number;
	/**
	 * Binds a pending consent request to the browser that opened it: when
	 * `/oauth/authorize` is answered with a redirect to this app's own consent
	 * page, the answer also sets an httpOnly, `SameSite=Lax` cookie naming the
	 * request, which `oauthConsent` reads. On by default; `false` turns it off.
	 */
	readonly consent?:
		| false
		| {
				/** The consent page's path: `/oauth/consent` by default. */
				readonly path?: `/${string}`;
				/**
				 * The app's public origin (`https://app.example`). Default: the
				 * origin of the request, which is wrong behind a proxy that
				 * ends TLS; give it then. Decides `Secure` and the `__Host-` name.
				 */
				readonly origin?: string;
		  };
}

/**
 * A `beforeAll` plugin relaying `MCP_RELAY_PATHS` of `@softistx/alxia` (`/mcp`,
 * `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`,
 * `/.well-known/oauth-authorization-server` and
 * `/.well-known/oauth-protected-resource/mcp`) to the API, which accepts them
 * from the relay alone with `requireProxySecret({ paths: MCP_RELAY_PATHS })`.
 * `/oauth/consent` and every other path fall through to the app.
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
	const consent =
		options.consent === false ? undefined : (options.consent ?? {});
	const path = consent?.path ?? CONSENT_PATH;
	if (!path.startsWith('/')) {
		throw new TypeError(
			`mcpRelay: consent.path must start with "/", got "${path}"`,
		);
	}
	const origin = consent?.origin;
	if (
		origin !== undefined &&
		!(URL.canParse(origin) && /^https?:$/.test(new URL(origin).protocol))
	) {
		throw new TypeError(
			`mcpRelay: consent.origin must be an http(s) origin, got "${origin}"`,
		);
	}
	const middleware = relayMiddleware({
		api: options.api,
		secret: options.secret,
		timeout,
		routes: MCP_RELAY_PATHS.map((path) => ({
			path,
			bodyLimit: path === '/mcp' ? MCP_BODY_LIMIT : OAUTH_BODY_LIMIT,
		})),
		response: (headers) => {
			headers.set(
				'content-security-policy',
				"default-src 'none'; frame-ancestors 'none'",
			);
			headers.set('x-content-type-options', 'nosniff');
		},
	});
	// Around the relay: its `Set-Cookie` removal has run by the time this adds
	// the app's own cookie.
	const binding: typeof middleware | undefined =
		consent === undefined
			? undefined
			: ((async (ctx, next) => {
					const response = (await middleware(ctx, next)) as Response;
					if (ctx.url.pathname !== '/oauth/authorize') return response;
					const app = origin ?? originalUrl(ctx).origin;
					const id = consentRequestOf(response, app, path);
					if (id === undefined) return response;
					const headers = new Headers(response.headers);
					headers.append(
						'set-cookie',
						consentBindingCookie(id, new URL(app).protocol === 'https:'),
					);
					return new Response(response.body, {
						status: response.status,
						statusText: response.statusText,
						headers,
					});
				}) as typeof middleware);
	return <App extends Alxia<Empty, ''>>(app: App): App =>
		app.use(binding ?? middleware) as unknown as App;
}
