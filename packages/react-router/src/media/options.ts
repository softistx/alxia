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

/** An answer of 400 and above, the proxy's own or the API's, as `onRefusal` receives it. */
export interface MediaRefusal {
	readonly status: number;
	/** `proxy` for a refusal the proxy gave itself, `api` for the API's answer. */
	readonly source: 'proxy' | 'api';
	/**
	 * The refusal's code: the body's `error` (the proxy's and `@softistx/alxia-media`'s),
	 * else the `code` of a problem or of the first entry of an `errors` array.
	 * `undefined` when the body gives none.
	 */
	readonly code: string | undefined;
	/** The JSON body, parsed; `undefined` when the API's was not JSON or was over 64 KiB. */
	readonly body: unknown;
	/** The headers that would be sent (the proxy's, or the API's allowed ones). */
	readonly headers: Headers;
}

/** The API's 2xx answer to a `PUT` or `DELETE`, as `onSuccess` receives it. */
export interface MediaSuccess {
	readonly status: number;
	/** The JSON body (`{ key, contentType, size }` for a `PUT`); `undefined` when it was not JSON. */
	readonly body: unknown;
	readonly headers: Headers;
}

/** What a hook returns: a `Response` sent as it is, data sent as JSON with the status it replaces, or `undefined` to keep the default. */
export type MediaHookResult =
	Response | Readonly<Record<string, unknown>> | unknown[] | undefined | void;

export interface MediaProxyOptions<Context = unknown> {
	/** The API's origin, an absolute `http://` or `https://` URL. */
	readonly api: string | URL;
	/**
	 * The kinds the browser may reach, each with the `maxBytes` of its
	 * `@softistx/alxia-media` kind. A path naming another kind is a 404; an upload that
	 * declares more than `maxBytes` is a 413 before the API is called.
	 */
	readonly kinds: Readonly<Record<string, MediaKindLimit>>;
	/**
	 * The session's token, from the request: `(request) => cookies.token(request)`.
	 * Empty is a 401 for a write (unless
	 * `anonymous`); a read goes on without it. A transient
	 * `OidcError` it throws (the issuer cannot answer) is a 503 `unavailable`,
	 * reads included, public images too; anything else it throws is a 500
	 * `proxy_misconfigured`.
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
	/**
	 * Words a refusal in the app's own shape. Called for every answer of 400
	 * and above, the proxy's (`source: 'proxy'`) and the API's, on reads and
	 * writes. Return a `Response` to send it as it is, data to send it as JSON
	 * with the refusal's status (and `no-store`), or `undefined` to keep the
	 * default. A hook that throws is a 500 `proxy_misconfigured`.
	 */
	readonly onRefusal?: (
		refusal: MediaRefusal,
		request: Request,
	) => MediaHookResult | Promise<MediaHookResult>;
	/**
	 * Shapes the API's 2xx JSON answer to a `PUT` or `DELETE` (a read streams a
	 * file and is never touched): `({ body }) => ({ ok: true, key: body.key })`.
	 * Same return rules as `onRefusal`; data keeps the API's status.
	 */
	readonly onSuccess?: (
		success: MediaSuccess,
		request: Request,
	) => MediaHookResult | Promise<MediaHookResult>;
	/**
	 * The query parameters of the incoming request that go to the API, on reads
	 * and writes: a list of names (`['x', 'y', 'size']`), or `true` for all of
	 * them. None by default. Names not listed are dropped.
	 */
	readonly forwardQuery?: true | readonly string[];
	/**
	 * Headers a write must carry, name to expected value (names compared
	 * without case, values exactly), in addition to the same-site check. A
	 * missing or different one is a 403 `header_required` before the API is
	 * called. `PUT` and `DELETE` only.
	 */
	readonly requireHeaders?: Readonly<Record<string, string>>;
	/**
	 * Relay a `PUT` or `DELETE` whose `getToken` gives no token, with no
	 * Bearer, for a write the API authorizes by something else (a grant in a
	 * header that `headers` copies). Off by default: such a write is a 401.
	 * The same-site check, `requireHeaders`, `kinds`, `maxBytes` and
	 * `timeout` apply as before, and a token there is still sent.
	 */
	readonly anonymous?: boolean;
}
