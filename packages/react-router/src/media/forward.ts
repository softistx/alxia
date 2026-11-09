import { answerHeaders } from './headers';
import type { MediaProxyOptions } from './options';
import { prefixOf, type Target } from './path';
import { refuse } from './refusal';

/** The longest delay a timer holds. */
const MAX_TIMER = 2_147_483_647;

/** Whether `timeout` is `Infinity` or a delay a timer can hold. */
const validTimeout = (wait: number): boolean =>
	wait === Number.POSITIVE_INFINITY ||
	(Number.isFinite(wait) && wait > 0 && wait <= MAX_TIMER);

/** Milliseconds the API has to send its response's headers. */
const TIMEOUT = 60_000;

export interface Upstream {
	readonly method: string;
	readonly headers: Headers;
	readonly body?: ReadableStream | null;
}

/** The API's answer for the browser: no redirect, the allowed headers, the body streamed. */
function answer(upstream: Response, abort: AbortController): Response {
	// The media routes never redirect: a 3xx would send the browser to the API's address.
	if (
		upstream.status >= 300 &&
		upstream.status < 400 &&
		upstream.status !== 304
	) {
		abort.abort();
		return refuse(502, 'unavailable');
	}
	const headers = answerHeaders(upstream.headers);
	if (upstream.body === null || upstream.status === 304) {
		abort.abort();
		return new Response(null, { status: upstream.status, headers });
	}
	return new Response(upstream.body, { status: upstream.status, headers });
}

/**
 * Sends the request to the API and answers with its response. One
 * `AbortController` is the client's way out (it aborts when the client leaves),
 * the deadline's and the answer's: whichever fires cuts the upstream request.
 */
export async function forward(
	options: MediaProxyOptions<never>,
	request: Request,
	target: Target,
	init: Upstream,
): Promise<Response> {
	if (options.timeout !== undefined && !validTimeout(options.timeout)) {
		return refuse(500, 'proxy_misconfigured', {
			message:
				'The proxy timeout must be Infinity or a number of milliseconds above 0 and at most 2147483647.',
		});
	}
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
	const query = options.forwardQuery;
	if (query !== undefined) {
		const incoming = new URL(request.url).searchParams;
		for (const [name, value] of incoming) {
			if (query === true || query.includes(name)) {
				url.searchParams.append(name, value);
			}
		}
	}
	const upstreamFetch = options.fetch ?? ((r: Request) => fetch(r));
	let expired = false;
	const wait = options.timeout ?? TIMEOUT;
	// `Infinity` is no deadline; anything else must fit a timer.
	const timer =
		wait === Number.POSITIVE_INFINITY
			? undefined
			: setTimeout(() => {
					expired = true;
					abort.abort();
				}, wait);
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
		return expired ? refuse(504, 'unavailable') : refuse(502, 'unavailable');
	} finally {
		// The headers are here, or the call failed: a long body still streams.
		if (timer !== undefined) clearTimeout(timer);
	}
	return answer(upstream, abort);
}
