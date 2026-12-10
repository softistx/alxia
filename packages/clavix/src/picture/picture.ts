import type { ClavixMachine } from '../machine';

/** The picture's size cap, in bytes, when `maxBytes` is not given: 2 MiB. */
const MAX_BYTES = 2 * 1024 * 1024;
/** Milliseconds the issuer's origin has to answer, headers and body. */
const TIMEOUT_MS = 10_000;
/** The redirects followed, each to an allowed origin. */
const MAX_REDIRECTS = 3;
const ACCOUNT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const VERSION = /^\d{1,10}$/;

/** Where the route lives, on the API and on the BFF alike. */
export const CLAVIX_PICTURE_PATH =
	'/media/accounts/:accountId/picture' as const;

/**
 * The trailing argument of a picture handler: the route's context. Optional
 * while `Ctx` is `unknown` (an `authorize` that reads only the request),
 * required once the app types what its `authorize` reads.
 */
export type ClavixPictureContextArgs<Ctx> = unknown extends Ctx
	? [context?: Ctx]
	: [context: Ctx];

export interface ClavixPictureOptions<Ctx = unknown> {
	/** The machine client: only `user` is used (scope `clavix:users.read`). */
	readonly machine: Pick<ClavixMachine, 'user'>;
	/**
	 * The tenant's issuer. The picture is fetched from this origin only (the
	 * same scheme, host and port), and a redirect that leaves it is refused.
	 */
	readonly issuer: string;
	/**
	 * Who may see whom. `false` answers 404, the same as a missing picture, so
	 * the route is no oracle for account ids. It also receives the route's
	 * context (what the app's middlewares added, such as the viewer), so a
	 * callback that reads only the request keeps working.
	 */
	readonly authorize: (
		request: Request,
		accountId: string,
		context: Ctx,
	) => boolean | Promise<boolean>;
	/** Other origins the picture may come from (for a picture host apart from the issuer). */
	readonly allowedOrigins?: readonly string[];
	/** The most bytes a picture may hold (default 2 MiB); a bigger one is a 404. */
	readonly maxBytes?: number;
	/** Milliseconds for the fetch of the picture (default 10 000). */
	readonly timeoutMs?: number;
	/** `fetch`, for a spec or a proxy (default the global one). */
	readonly fetch?: typeof fetch;
}

export type ClavixPictureHandler<Ctx = unknown> = (
	request: Request,
	accountId: string,
	...context: ClavixPictureContextArgs<Ctx>
) => Promise<Response>;

const NO_STORE = {
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
} as const;

const refuse = (status: number, error: string, headers: HeadersInit = {}) =>
	new Response(JSON.stringify({ error }), {
		status,
		headers: { 'content-type': 'application/json', ...NO_STORE, ...headers },
	});

/** The ETag of a picture: a hash of its URL, which Clavix changes with the picture. */
async function etagOf(url: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(url),
	);
	const hex = [...new Uint8Array(digest).slice(0, 12)]
		.map((byte) => byte.toString(16).padStart(2, '0'))
		.join('');
	return `"${hex}"`;
}

/** Whether `If-None-Match` names the ETag (weak comparison, `*` included). */
function matches(header: string | null, etag: string): boolean {
	if (header === null) return false;
	return header
		.split(',')
		.map((part) => part.trim().replace(/^W\//, ''))
		.some((part) => part === '*' || part === etag);
}

/** A stream that errors once more than `max` bytes went through it. */
function capped(source: ReadableStream<Uint8Array>, max: number) {
	let seen = 0;
	return source.pipeThrough(
		new TransformStream<Uint8Array, Uint8Array>({
			transform(chunk, controller) {
				seen += chunk.byteLength;
				if (seen > max) controller.error(new RangeError('picture too large'));
				else controller.enqueue(chunk);
			},
		}),
	);
}

/**
 * `GET /media/accounts/:accountId/picture?v=<pictureVersion>` for an API: the
 * account's Clavix picture, read live through the machine client and
 * streamed, so an app serves it from its own origin (CSP `img-src 'self'`)
 * and keeps no copy.
 *
 * - `authorize` false, an unknown account, no picture, a picture that is not
 *   an image, too large or off the allowed origins: 404 (the avatar shows
 *   initials).
 * - Clavix or the picture's host unreachable: 503 with `retry-after`.
 * - `ETag` and a 304 on `If-None-Match`; with `v`, a year's immutable private
 *   cache, without it one minute.
 *
 * ```ts
 * const picture = clavixPictureHandler({ machine, issuer, authorize });
 * app.get(CLAVIX_PICTURE_PATH, ({ request, params }) =>
 *   picture(request, params.accountId)); // a typed `Ctx` adds the context as a 3rd argument
 * ```
 *
 * `Ctx` types the context `authorize` reads as its third argument: the
 * route passes its own, and a handler mounted by hand passes it as the
 * third argument of the call.
 */
export function clavixPictureHandler<Ctx = unknown>(
	options: ClavixPictureOptions<Ctx>,
): ClavixPictureHandler<Ctx> {
	const maxBytes = options.maxBytes ?? MAX_BYTES;
	const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
	const send = options.fetch ?? fetch;
	const origins = new Set(
		[options.issuer, ...(options.allowedOrigins ?? [])].map(
			(value) => new URL(value).origin,
		),
	);
	const allowed = (url: URL) =>
		origins.has(url.origin) && url.username === '' && url.password === '';

	async function download(
		first: URL,
		signal: AbortSignal,
	): Promise<Response | null> {
		let url = first;
		for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
			if (!allowed(url)) return null;
			const response = await send(url, {
				method: 'GET',
				headers: { accept: 'image/*' },
				redirect: 'manual',
				signal,
			});
			if (response.status >= 300 && response.status < 400) {
				const location = response.headers.get('location');
				await response.body?.cancel();
				if (location === null) return null;
				try {
					url = new URL(location, url);
				} catch {
					return null;
				}
				continue;
			}
			return response;
		}
		return null;
	}

	return async (request, accountId, ...rest) => {
		if (request.method !== 'GET' && request.method !== 'HEAD') {
			return refuse(405, 'method_not_allowed', { allow: 'GET, HEAD' });
		}
		const version = new URL(request.url).searchParams.get('v');
		if (
			!ACCOUNT_ID.test(accountId) ||
			(version !== null && !VERSION.test(version))
		) {
			return refuse(404, 'not_found');
		}
		if (
			!(await // `rest` is `[context?]` or `[context]` by `Ctx`; `authorize` takes `Ctx`.
			options.authorize(request, accountId, rest[0] as Ctx))
		) {
			return refuse(404, 'not_found');
		}
		let picture: URL;
		try {
			const user = await options.machine.user({ id: accountId });
			if (user === null || user.picture === null) {
				return refuse(404, 'not_found');
			}
			picture = new URL(user.picture);
		} catch (error) {
			if (
				error instanceof TypeError &&
				error.message.startsWith('Invalid URL')
			) {
				return refuse(404, 'not_found');
			}
			return refuse(503, 'unavailable', { 'retry-after': '30' });
		}
		if (!allowed(picture)) return refuse(404, 'not_found');
		const etag = await etagOf(picture.href);
		const cache =
			version === null
				? 'private, max-age=60'
				: 'private, max-age=31536000, immutable';
		const common = { etag, 'cache-control': cache, vary: 'cookie' };
		if (matches(request.headers.get('if-none-match'), etag)) {
			return new Response(null, { status: 304, headers: common });
		}
		const abort = new AbortController();
		const timer = setTimeout(() => abort.abort(), timeoutMs);
		let upstream: Response | null;
		try {
			upstream = await download(picture, abort.signal);
		} catch {
			clearTimeout(timer);
			return refuse(503, 'unavailable', { 'retry-after': '30' });
		}
		clearTimeout(timer);
		const type = upstream?.headers.get('content-type') ?? '';
		const declared = Number(upstream?.headers.get('content-length') ?? 0);
		if (
			upstream === null ||
			upstream.status === 404 ||
			upstream.status === 410
		) {
			return refuse(404, 'not_found');
		}
		if (!upstream.ok) {
			await upstream.body?.cancel();
			return refuse(503, 'unavailable', { 'retry-after': '30' });
		}
		// An SVG can carry script: only raster images pass.
		if (
			!/^image\/(?!svg)/i.test(type) ||
			declared > maxBytes ||
			upstream.body === null
		) {
			await upstream.body?.cancel();
			return refuse(404, 'not_found');
		}
		const headers = new Headers({
			...common,
			'content-type': type,
			'x-content-type-options': 'nosniff',
			'content-security-policy': "default-src 'none'; sandbox",
			'cross-origin-resource-policy': 'same-origin',
		});
		if (request.method === 'HEAD') {
			await upstream.body.cancel();
			return new Response(null, { status: 200, headers });
		}
		return new Response(capped(upstream.body, maxBytes), {
			status: 200,
			headers,
		});
	};
}
