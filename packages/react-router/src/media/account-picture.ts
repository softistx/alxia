import { isCrossSite } from '../errors/cross-site';
import {
	extraHeaders,
	type HeaderValues,
	isOutage,
} from '../errors/upstream-headers';
import { answerHeaders } from './headers';
import type { MediaArgs } from './options';
import { notFound, refuse } from './refusal';

const ACCOUNT_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** A version is digits only, up to 13: a date in milliseconds fits. */
const VERSION = /^\d{1,13}$/;
/** Milliseconds the API has to send its response's headers. */
const TIMEOUT_MS = 30_000;
/** Request headers that reach the API. */
const FORWARDED = [
	'if-none-match',
	'range',
	'if-range',
	'accept-language',
] as const;

interface AccountPictureRelayBase<Context> {
	/** The API's origin, an absolute `http://` or `https://` URL. */
	readonly upstream: string | URL;
	/** Whether the request has a session. Without one, `signedOut` answers. */
	readonly hasSession: (request: Request) => boolean | Promise<boolean>;
	/**
	 * The app's sign-in answer: return a `Response` (a redirect) or throw one,
	 * as a loader does. Also called on a 401 from the API.
	 */
	readonly signedOut: (request: Request) => Response | never;
	/** Extra upstream headers (client name, proxy secret), fixed or per request. */
	readonly headers?:
		| HeaderValues
		| ((
				request: Request,
				args: MediaArgs<Context>,
		  ) => HeaderValues | Promise<HeaderValues>);
	/** The path the API serves the picture at: `/media/accounts/:accountId/picture` by default. */
	readonly apiPath?: `/${string}:accountId${string}`;
	/** The app's own origin for the cross-site check; the request's own by default. */
	readonly origin?: string | (() => string | undefined);
	/** Milliseconds the API has to send its headers (default 30 000). */
	readonly timeout?: number;
}

/** The upstream request is signed here, then sent with `fetch`. */
interface SignedRelay {
	/**
	 * Signs the upstream request: the session's access token as `Authorization:
	 * Bearer`, or `DPoP` plus its proof for DPoP-bound tokens. Receives the
	 * request about to be sent and the incoming one; returns the request to send.
	 */
	readonly signRequest: (
		upstream: Request,
		source: Request,
	) => Request | Promise<Request>;
	/** The `fetch` used upstream (the global one by default). */
	readonly fetch?: (request: Request) => Promise<Response>;
	readonly send?: never;
}

/** A sender that signs, sends and retries by itself (a DPoP nonce challenge). */
interface SendingRelay {
	/**
	 * Signs and performs the upstream request, and returns its `Response`: a
	 * sender that signs by method and URL and retries on `use_dpop_nonce` fits
	 * here. Receives the request about to be sent and the incoming one. The
	 * request's `signal` carries the timeout. The relay filters the response as
	 * usual. Used instead of `signRequest` and `fetch`.
	 */
	readonly send: (upstream: Request, source: Request) => Promise<Response>;
	readonly signRequest?: never;
	readonly fetch?: never;
}

/** Exactly one of `signRequest` and `send` is required. */
export type AccountPictureRelayOptions<Context = unknown> =
	AccountPictureRelayBase<Context> & (SignedRelay | SendingRelay);

/** What the browser needs of the API's answer: a 3xx is never passed on. */
const MOVED = (status: number) =>
	status >= 300 && status < 400 && status !== 304;

/**
 * A resource route's `loader` for `GET /media/accounts/:accountId/picture?v=`:
 * a Clavix account's picture relayed from the API, so the browser stays on
 * the app's origin (`img-src 'self'`).
 *
 * Same-site only; the id and the version are checked before the API is called;
 * without a session `signedOut` answers; `If-None-Match`, `Range`, `If-Range`
 * and `Accept-Language` go up, the request is signed by `signRequest`; the
 * status (200, 304, 404, 503…) and the cache headers come back, the body
 * streamed.
 *
 * ```ts
 * // app/routes/media.accounts.$accountId.picture.ts
 * export const loader = accountPictureRelay({ upstream, hasSession, signedOut, signRequest });
 * ```
 */
export function accountPictureRelay<Context = unknown>(
	options: AccountPictureRelayOptions<Context>,
): (args: MediaArgs<Context>) => Promise<Response> {
	return async (args) => {
		const { request } = args;
		if (request.method !== 'GET' && request.method !== 'HEAD') {
			return refuse(405, 'method_not_allowed', {}, { allow: 'GET, HEAD' });
		}
		const origin =
			typeof options.origin === 'function' ? options.origin() : options.origin;
		if (isCrossSite(request, origin)) return refuse(403, 'forbidden');
		const accountId = args.params?.['accountId'];
		const version = new URL(request.url).searchParams.get('v') ?? '0';
		if (
			accountId === undefined ||
			!ACCOUNT_ID.test(accountId) ||
			!VERSION.test(version)
		) {
			return notFound();
		}
		if (!(await options.hasSession(request))) {
			return options.signedOut(request);
		}
		const wait = options.timeout ?? TIMEOUT_MS;
		if (!(wait > 0 && wait <= 2_147_483_647)) {
			return refuse(500, 'proxy_misconfigured', {
				message:
					'The picture relay timeout must be a number of milliseconds above 0 and at most 2147483647.',
			});
		}
		const path = (
			options.apiPath ?? '/media/accounts/:accountId/picture'
		).replace(':accountId', accountId);
		const url = new URL(path, options.upstream);
		url.searchParams.set('v', version);
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			const headers = await extraHeaders(
				options.headers,
				request,
				args as MediaArgs<Context>,
			);
			headers.set('accept', 'image/*');
			for (const name of FORWARDED) {
				const value = request.headers.get(name);
				if (value !== null) headers.set(name, value);
			}
			const abort = new AbortController();
			if (request.signal.aborted) abort.abort();
			else {
				request.signal.addEventListener('abort', () => abort.abort(), {
					once: true,
				});
			}
			timer = setTimeout(() => abort.abort(), wait);
			const upstream = new Request(url, {
				method: request.method,
				headers,
				signal: abort.signal,
				redirect: 'manual',
			});
			const send =
				options.send ??
				(async (toSign: Request, source: Request) =>
					(options.fetch ?? ((r: Request) => fetch(r)))(
						await options.signRequest(toSign, source),
					));
			return await answer(
				upstream,
				request,
				send,
				options.signedOut,
				abort,
				timer,
			);
		} catch (thrown) {
			clearTimeout(timer);
			// A `signedOut` that threw its redirect, as a loader does.
			if (thrown instanceof Response) throw thrown;
			return refuse(502, 'unavailable');
		}
	};
}

async function answer(
	sent: Request,
	request: Request,
	send: (upstream: Request, source: Request) => Promise<Response>,
	signedOut: (request: Request) => Response | never,
	abort: AbortController,
	timer: ReturnType<typeof setTimeout>,
): Promise<Response> {
	let upstream: Response;
	try {
		upstream = await send(sent, request);
	} catch (thrown) {
		if (thrown instanceof Response) throw thrown;
		if (isOutage(thrown)) return refuse(503, 'unavailable');
		return refuse(abort.signal.aborted ? 504 : 502, 'unavailable');
	} finally {
		clearTimeout(timer);
	}
	if (upstream.status === 401) {
		abort.abort();
		return signedOut(request);
	}
	if (MOVED(upstream.status)) {
		abort.abort();
		return refuse(502, 'unavailable');
	}
	const headers = answerHeaders(upstream.headers);
	headers.set('x-content-type-options', 'nosniff');
	if (upstream.status >= 400) headers.set('cache-control', 'no-store');
	if (upstream.status === 304 || upstream.body === null) {
		abort.abort();
		return new Response(null, { status: upstream.status, headers });
	}
	return new Response(upstream.body, { status: upstream.status, headers });
}
