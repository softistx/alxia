import { answerHeaders } from './headers';
import type { MediaProxyOptions } from './options';
import { prefixOf, type Target } from './path';
import { refuse } from './refusal';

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
	let expired = false;
	const timer = setTimeout(() => {
		expired = true;
		abort.abort();
	}, options.timeout ?? TIMEOUT);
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
		clearTimeout(timer);
	}
	return answer(upstream, abort);
}
