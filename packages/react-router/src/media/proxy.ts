import { isCrossSite } from '../errors/cross-site';

type HeaderValues = Record<string, string | null | undefined> | Headers;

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
	/** The session's token, from the request: `(request) => cookies.token(request)`. Empty is a 401 for a write; a read goes on without it. */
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
	/** The `fetch` used upstream. The global one by default. */
	readonly fetch?: (request: Request) => Promise<Response>;
}

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SIZE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UNSAFE = /[\r\n\0]/;

/** Request headers that reach the API, besides the proxy's own: a conditional or ranged read, an upload's type and length. */
const READ_HEADERS = ['range', 'if-none-match', 'if-range', 'accept'] as const;
const WRITE_HEADERS = ['content-type', 'content-length'] as const;

/** Response headers that stay between the API and the proxy. */
const DROPPED = new Set([
	'set-cookie',
	'set-cookie2',
	'connection',
	'keep-alive',
	'transfer-encoding',
	'proxy-authenticate',
	'upgrade',
	'te',
	'trailer',
]);

function refuse(
	status: number,
	code: string,
	message: string,
	headers: HeadersInit = {},
): Response {
	return new Response(JSON.stringify({ code, message }), {
		status,
		headers: {
			'content-type': 'application/json',
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff',
			...headers,
		},
	});
}

const notFound = (): Response =>
	refuse(404, 'not_found', 'There is no such file.');

const prefixOf = (value: string | undefined, fallback: string): string =>
	(value ?? fallback).replace(/\/+$/, '');

interface Target {
	readonly kind: string;
	readonly limit: MediaKindLimit;
	/** The path under the prefix, after the kind: empty, or `/<key>[/<size>]`. */
	readonly rest: string;
	readonly key: string | undefined;
}

/** The kind, key and size a path names, or `undefined` for a path that is not one of the media routes. */
function parse(
	request: Request,
	options: MediaProxyOptions<never>,
): Target | undefined {
	const prefix = prefixOf(options.prefix, '/media');
	const { pathname } = new URL(request.url);
	if (!pathname.startsWith(`${prefix}/`)) return undefined;
	const [kind, key, size, ...extra] = pathname
		.slice(prefix.length + 1)
		.split('/');
	if (kind === undefined || !Object.hasOwn(options.kinds, kind)) {
		return undefined;
	}
	const limit = options.kinds[kind] as MediaKindLimit;
	if (key === undefined) return { kind, limit, rest: '', key: undefined };
	if (extra.length > 0 || !KEY.test(key)) return undefined;
	if (size === undefined) return { kind, limit, rest: `/${key}`, key };
	if (!SIZE.test(size)) return undefined;
	return { kind, limit, rest: `/${key}/${size}`, key };
}

async function upstreamHeaders(
	options: MediaProxyOptions<never>,
	args: MediaArgs,
	token: string | undefined,
	forwarded: readonly string[],
): Promise<Headers> {
	const { headers } = options;
	const extra =
		typeof headers === 'function'
			? await headers(args.request, args as MediaArgs<never>)
			: headers;
	const out = new Headers();
	for (const [name, value] of extra instanceof Headers
		? extra.entries()
		: Object.entries(extra ?? {})) {
		if (value !== null && value !== undefined) out.set(name, value);
	}
	// Only what the media routes use is copied from the browser: its cookies,
	// its Authorization and any API key never go.
	for (const name of forwarded) {
		const value = args.request.headers.get(name);
		if (value !== null) out.set(name, value);
	}
	if (token !== undefined) out.set('authorization', `Bearer ${token}`);
	return out;
}

function answer(upstream: Response, abort: AbortController): Response {
	// The media routes never redirect: a 3xx would send the browser to the API's address.
	if (
		upstream.status >= 300 &&
		upstream.status < 400 &&
		upstream.status !== 304
	) {
		abort.abort();
		return refuse(502, 'unavailable', 'The API answered with a redirect.');
	}
	const headers = new Headers();
	for (const [name, value] of upstream.headers) {
		if (!DROPPED.has(name)) headers.append(name, value);
	}
	// fetch has decoded a body it was told is encoded; its length is not the header's.
	if (headers.has('content-encoding')) {
		headers.delete('content-encoding');
		headers.delete('content-length');
	}
	if (upstream.body === null || upstream.status === 304) {
		abort.abort();
		return new Response(null, { status: upstream.status, headers });
	}
	return new Response(upstream.body, { status: upstream.status, headers });
}

async function forward(
	options: MediaProxyOptions<never>,
	request: Request,
	target: Target,
	init: { method: string; headers: Headers; body?: ReadableStream | null },
): Promise<Response> {
	const abort = new AbortController();
	if (request.signal.aborted) abort.abort();
	else {
		request.signal.addEventListener('abort', () => abort.abort(), {
			once: true,
		});
	}
	const url = new URL(
		`${prefixOf(options.apiPrefix ?? options.prefix, '/media')}/${target.kind}${target.rest}`,
		options.api,
	);
	const upstreamFetch = options.fetch ?? ((r: Request) => fetch(r));
	let upstream: Response;
	try {
		upstream = await upstreamFetch(
			new Request(url, {
				method: init.method,
				headers: init.headers,
				signal: abort.signal,
				redirect: 'manual',
				...(init.body ? { body: init.body, duplex: 'half' } : {}),
			} as RequestInit),
		);
	} catch {
		return refuse(502, 'unavailable', 'The API is unreachable.');
	}
	return answer(upstream, abort);
}

async function checked(
	options: MediaProxyOptions<never>,
	args: MediaArgs,
	methods: readonly string[],
): Promise<Response | Target> {
	const { request } = args;
	if (!methods.includes(request.method)) {
		return refuse(405, 'method_not_allowed', `Use ${methods.join(' or ')}.`, {
			allow: methods.join(', '),
		});
	}
	const origin =
		typeof options.origin === 'function' ? options.origin() : options.origin;
	if (isCrossSite(request, origin)) {
		return refuse(403, 'forbidden', 'Cross-site request refused.');
	}
	return parse(request, options) ?? notFound();
}

async function tokenOf(
	options: MediaProxyOptions<never>,
	request: Request,
): Promise<string | undefined> {
	const token = await options.getToken(request);
	return token && !UNSAFE.test(token) ? token : undefined;
}

async function build(
	options: MediaProxyOptions<never>,
	args: MediaArgs,
	token: string | undefined,
	forwarded: readonly string[],
): Promise<Headers | Response> {
	try {
		return await upstreamHeaders(options, args, token, forwarded);
	} catch {
		return refuse(
			500,
			'proxy_misconfigured',
			"The proxy's upstream headers are not valid (a name or a value no header can hold, or the headers function threw).",
		);
	}
}

/**
 * A resource route's `loader`: `GET` and `HEAD` of `<prefix>/<kind>/<key>`
 * and `<prefix>/<kind>/<key>/<size>`, relayed to the API with the session's
 * Bearer. `Range`, `If-None-Match` and `If-Range` go up; the status (`200`,
 * `206`, `304`, `404`, `416`, ...) and the headers come back as they are, the
 * body streamed, never held. Without a session the read still goes (a public
 * kind needs none) and the API answers `404` for the rest.
 */
export async function proxyMediaRead<Context = unknown>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	const opts = options as MediaProxyOptions<never>;
	const target = await checked(opts, args, ['GET', 'HEAD']);
	if (target instanceof Response) return target;
	if (target.key === undefined) return notFound();
	const headers = await build(
		opts,
		args,
		await tokenOf(opts, args.request),
		READ_HEADERS,
	);
	if (headers instanceof Response) return headers;
	return forward(opts, args.request, target, {
		method: args.request.method,
		headers,
	});
}

/**
 * A resource route's `action`: `PUT <prefix>/<kind>` with the raw file as the
 * body, and `DELETE <prefix>/<kind>/<key>` for a kind that allows it. A
 * session is required (401). An upload that declares a `Content-Length` over
 * the kind's `maxBytes` is a 413 before the API is called; the body is
 * streamed to the API, never held, and the API caps one that declares no
 * length. The API's answer (`{ key, contentType, size }`, or a 400, 403, 408,
 * 413, 415, 422, 429, 503) comes back as it is.
 */
export async function proxyMediaWrite<Context = unknown>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	const opts = options as MediaProxyOptions<never>;
	const { request } = args;
	const target = await checked(opts, args, ['PUT', 'DELETE']);
	if (target instanceof Response) return target;
	const isPut = request.method === 'PUT';
	if (isPut !== (target.key === undefined)) return notFound();
	if (target.rest.split('/').length > 2) return notFound();
	const token = await tokenOf(opts, request);
	if (token === undefined) {
		return refuse(401, 'unauthenticated', 'Sign in to continue.');
	}
	if (isPut) {
		const declared = request.headers.get('content-length');
		if (declared !== null) {
			if (!/^\d+$/.test(declared)) {
				return refuse(400, 'bad_request', 'The Content-Length is not valid.');
			}
			if (Number(declared) > target.limit.maxBytes) {
				return refuse(413, 'too_large', 'The file is too large.', {});
			}
		}
	}
	const headers = await build(opts, args, token, isPut ? WRITE_HEADERS : []);
	if (headers instanceof Response) return headers;
	return forward(opts, request, target, {
		method: request.method,
		headers,
		body: isPut ? request.body : null,
	});
}
