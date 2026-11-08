import type { HeaderValues } from '../errors/upstream-headers';

/**
 * What React Router gives a resource route's `loader` and `action`: the
 * request and, for the `headers` function, the route's `context` and
 * `params`. Both are optional so a call with the request alone type-checks.
 */
export interface MediaArgs<Context = unknown> {
	readonly request: Request;
	readonly context?: Context;
	readonly params?: Readonly<Record<string, string | undefined>>;
}

/** What the proxy knows about a kind: the most bytes an upload may declare. */
export interface MediaKindLimit {
	readonly maxBytes: number;
}

export interface MediaProxyOptions<Context = unknown> {
	/** The API's origin, an absolute `http://` or `https://` URL. */
	readonly api: string | URL;
	/**
	 * The kinds the browser may reach, each with the `maxBytes` of its
	 * `@alxia/media` kind. A path naming another kind is a 404; an upload that
	 * declares more than `maxBytes` is a 413 before the API is called.
	 */
	readonly kinds: Readonly<Record<string, MediaKindLimit>>;
	/**
	 * The session's token, from the request: `(request) => cookies.token(request)`.
	 * Empty is a 401 for a write; a read goes on without it. A function that
	 * throws is a 500 `proxy_misconfigured`.
	 */
	readonly getToken: (
		request: Request,
	) => string | null | undefined | Promise<string | null | undefined>;
	/**
	 * Extra upstream headers (client name, proxy secret, `X-Forwarded-For`),
	 * fixed or built per request from the request and the route's arguments.
	 * A `null` or `undefined` value is left out. They reach the API only.
	 */
	readonly headers?:
		| HeaderValues
		| ((
				request: Request,
				args: MediaArgs<Context>,
		  ) => HeaderValues | Promise<HeaderValues>);
	/** The app's own origin for the cross-site check; the request's own by default. */
	readonly origin?: string | (() => string | undefined);
	/** The path the route is mounted at on the app: `/media` by default. */
	readonly prefix?: `/${string}`;
	/** The path `mediaRoutes` is mounted at on the API: the same as `prefix` by default. */
	readonly apiPrefix?: `/${string}`;
	/** The `fetch` used upstream. The global `fetch` by default. */
	readonly fetch?: (request: Request) => Promise<Response>;
	/**
	 * Milliseconds the API has to send its response's headers: 60 000 by
	 * default; past it, a 504 `unavailable` and the upstream request is
	 * aborted. The timer stops when the headers arrive, so a long download
	 * still streams. An upload is answered after its body, so raise it for
	 * large files. `Infinity` sets no deadline; any other value that is not
	 * above 0 and at most 2147483647 is a 500 `proxy_misconfigured`.
	 */
	readonly timeout?: number;
	/**
	 * Let a `PUT` with no `Content-Length` (a chunked body) go on, the API
	 * capping the stream. Off by default: such an upload is a 411
	 * `length_required` at the proxy, so the size is checked before a byte is
	 * sent.
	 */
	readonly allowUnsized?: boolean;
}
