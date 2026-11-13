import { LINK_JSON_HEADER } from './model/link-post';

/**
 * A link route's redirects as data, for a page that posts with `fetch`: the
 * browser follows a 302 and reads the next page, so a promise-based form
 * would show a success. A redirect becomes a 200 `{ redirect: location }`
 * with its other headers (the cookies) kept (not `Location`, nor the body's
 * `Content-*` headers); a React Router `replace()` redirect adds
 * `replace: true`; `X-Remix-Reload-Document` is dropped, the page decides how
 * it navigates. Any other response is returned as it is.
 */
export function handOver(response: Response): Response {
	const location = response.headers.get('location');
	if (response.status < 300 || response.status >= 400 || location === null) {
		return response;
	}
	const headers = new Headers(response.headers);
	for (const name of [
		'location',
		'content-length',
		'content-type',
		'content-encoding',
		'x-remix-replace',
		'x-remix-reload-document',
	]) {
		headers.delete(name);
	}
	const replace = response.headers.get('x-remix-replace') === 'true';
	return Response.json(
		replace ? { redirect: location, replace } : { redirect: location },
		{ headers },
	);
}

/**
 * Wraps a link route's action so a `fetch` caller gets {@link handOver}'s form
 * of every redirect, the one it returns and the one it throws (`linkArgs`
 * throws a 302 for a refused token). Only a request that carries the
 * `X-Alxia-Link: json` header (what `postLinkArgs` sends) is handed over: a
 * native form post or a `<Form>` keeps its redirect. A thrown value that is
 * not a response is rethrown.
 */
export function handingOver<A extends { readonly request: Request }, R>(
	action: (args: A) => Promise<R> | R,
): (args: A) => Promise<Exclude<R, Response> | Response> {
	return async (args) => {
		const wanted = args.request.headers.get(LINK_JSON_HEADER) === 'json';
		try {
			const result = await action(args);
			return (
				wanted && result instanceof Response ? handOver(result) : result
			) as Exclude<R, Response> | Response;
		} catch (error) {
			if (wanted && error instanceof Response) return handOver(error);
			throw error;
		}
	};
}
