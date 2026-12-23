import {
	extraHeaders,
	isOutage,
	usableToken,
} from '../errors/upstream-headers';
import type { MediaArgs, MediaProxyOptions } from './options';
import { refuse } from './refusal';

/** Request headers that reach the API, besides the proxy's own: a conditional or ranged read, an upload's type and length. */
export const READ_HEADERS = [
	'range',
	'if-none-match',
	'if-range',
	'accept',
] as const;
export const WRITE_HEADERS = ['content-type', 'content-length'] as const;

/**
 * The only response headers that reach the browser. Anything else the API
 * (or a proxy before it) adds stays behind: `set-cookie`, `www-authenticate`,
 * `alt-svc`, `access-control-*`, `server`, `link`, `content-location`.
 */
const ANSWERED = new Set([
	'content-type',
	'content-length',
	'content-range',
	'accept-ranges',
	'etag',
	'last-modified',
	'cache-control',
	'content-disposition',
	'x-content-type-options',
	'cross-origin-resource-policy',
	'content-security-policy',
	'retry-after',
	'vary',
]);

/** The API's response headers the browser may see. */
export function answerHeaders(upstream: Headers): Headers {
	const headers = new Headers();
	for (const [name, value] of upstream) {
		if (ANSWERED.has(name)) headers.append(name, value);
	}
	// fetch has decoded a body it was told is encoded: the length is not the API's.
	if (upstream.has('content-encoding')) headers.delete('content-length');
	return headers;
}

/** The headers sent to the API, or the 500 that says the app's `headers` or `getToken` is broken. */
export async function build(
	options: MediaProxyOptions<never>,
	args: MediaArgs,
	token: string | undefined,
	forwarded: readonly string[],
): Promise<Headers | Response> {
	try {
		const out = await extraHeaders(
			options.headers,
			args.request,
			args as MediaArgs<never>,
		);
		// Only what the media routes use is copied from the browser: its cookies,
		// its Authorization and any API key never go.
		for (const name of forwarded) {
			const value = args.request.headers.get(name);
			if (value !== null) out.set(name, value);
		}
		if (token !== undefined) out.set('authorization', `Bearer ${token}`);
		return out;
	} catch {
		return misconfigured(
			"The proxy's upstream headers are not valid (a name or a value no header can hold, or the headers function threw).",
		);
	}
}

/**
 * The session's token: `undefined` for none, or the answer for a `getToken` that
 * throws: 503 for a transient `OidcError`, 500 otherwise.
 */
export async function tokenOf(
	options: MediaProxyOptions<never>,
	request: Request,
): Promise<string | undefined | Response> {
	try {
		return usableToken(await options.getToken(request));
	} catch (error) {
		if (isOutage(error)) return refuse(503, 'unavailable');
		return misconfigured("The proxy's getToken threw.");
	}
}

function misconfigured(message: string): Response {
	return refuse(500, 'proxy_misconfigured', { message });
}
