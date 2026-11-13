/**
 * A link route's redirects as data, for a page that posts with `fetch`: the
 * browser follows a 302 and reads the next page, so a promise-based form
 * would show a success. A redirect becomes a 200 `{ redirect: location }`
 * with its other headers (the cookies) kept; any other response is returned
 * as it is.
 */
export function handOver(response: Response): Response {
	const location = response.headers.get('location');
	if (response.status < 300 || response.status >= 400 || location === null) {
		return response;
	}
	const headers = new Headers(response.headers);
	headers.delete('location');
	return Response.json({ redirect: location }, { headers });
}

/**
 * Wraps a link route's action so a fetch caller gets {@link handOver}'s form
 * of every redirect, the one it returns and the one it throws (`linkArgs`
 * throws a 302 for a refused token). A thrown value that is not a response
 * is rethrown.
 */
export function handingOver<A extends readonly unknown[], R>(
	action: (...args: A) => Promise<R> | R,
): (...args: A) => Promise<Exclude<R, Response> | Response> {
	return async (...args) => {
		try {
			const result = await action(...args);
			return (result instanceof Response ? handOver(result) : result) as
				| Exclude<R, Response>
				| Response;
		} catch (error) {
			if (error instanceof Response) return handOver(error);
			throw error;
		}
	};
}
