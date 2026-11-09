import { forward } from './forward';
import { build, READ_HEADERS, tokenOf } from './headers';
import type { MediaArgs, MediaProxyOptions } from './options';
import { checked } from './path';
import { notFound } from './refusal';
import { respond } from './respond';

/**
 * A resource route's `loader`: `GET` and `HEAD` of `<prefix>/<kind>/<key>`
 * and `<prefix>/<kind>/<key>/<size>`, relayed to the API with the session's
 * Bearer. `Range`, `If-None-Match` and `If-Range` go up; the status (`200`,
 * `206`, `304`, `404`, `416`, ...) and the allowed headers come back, the body
 * streamed, never held. Without a session the read still goes (a public kind
 * needs none) and the API answers `404` for the rest.
 */
export async function proxyMediaRead<Context = unknown>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	return respond(options as MediaProxyOptions<never>, args.request, false, () =>
		relay(args, options),
	);
}

async function relay<Context>(
	args: MediaArgs<Context>,
	options: MediaProxyOptions<Context>,
): Promise<Response> {
	const opts = options as MediaProxyOptions<never>;
	const target = checked(opts, args, ['GET', 'HEAD']);
	if (target instanceof Response) return target;
	if (target.key === undefined) return notFound();
	const token = await tokenOf(opts, args.request);
	if (token instanceof Response) return token;
	const headers = await build(opts, args, token, READ_HEADERS);
	if (headers instanceof Response) return headers;
	return forward(opts, args.request, target, {
		method: args.request.method,
		headers,
	});
}
