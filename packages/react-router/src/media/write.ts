import { forward } from './forward';
import { build, tokenOf, WRITE_HEADERS } from './headers';
import type { MediaArgs, MediaProxyOptions } from './options';
import { checked } from './path';
import { notFound, refuse } from './refusal';
import { respond } from './respond';

/**
 * A resource route's `action`: `PUT <prefix>/<kind>` with the raw file as the
 * body, and `DELETE <prefix>/<kind>/<key>` for a kind that allows it. A
 * session is required (401) unless `anonymous` is `true`. An upload with no `Content-Length` is a 411
 * (unless `allowUnsized`), a malformed one a 400 `size_mismatch`, and one
 * over the kind's `maxBytes` a 413 `too_large` before the API is called; the
 * body is streamed to the API, never held. The API's answer (`{ key,
 * contentType, size }`, or a 400, 403, 408, 413, 415, 422, 429, 503) comes
 * back as it is.
 */
export async function proxyMediaWrite<Context = unknown>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	return respond(options as MediaProxyOptions<never>, args.request, true, () =>
		relay(args, options),
	);
}

async function relay<Context>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	const opts = options as MediaProxyOptions<never>;
	const { request } = args;
	const target = checked(opts, args, ['PUT', 'DELETE']);
	if (target instanceof Response) return target;
	const isPut = request.method === 'PUT';
	if (isPut !== (target.key === undefined)) return notFound();
	if (target.rest.split('/').length > 2) return notFound();
	try {
		for (const [name, expected] of Object.entries(opts.requireHeaders ?? {})) {
			if (request.headers.get(name) !== expected) {
				return refuse(403, 'header_required');
			}
		}
	} catch {
		return refuse(500, 'proxy_misconfigured', {
			message: "The proxy's requireHeaders names a header no request can hold.",
		});
	}
	const token = await tokenOf(opts, request);
	if (token instanceof Response) return token;
	if (token === undefined && opts.anonymous !== true) {
		return refuse(401, 'unauthenticated');
	}
	if (isPut) {
		const declared = request.headers.get('content-length');
		if (declared === null) {
			if (opts.allowUnsized !== true) return refuse(411, 'length_required');
		} else {
			if (!/^\d+$/.test(declared)) return refuse(400, 'size_mismatch');
			if (Number(declared) > target.limit.maxBytes) {
				return refuse(413, 'too_large', { limit: target.limit.maxBytes });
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
