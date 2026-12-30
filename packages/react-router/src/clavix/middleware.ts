import { appendSetCookies } from './state';

/** What the middleware needs of the session. */
export interface RefreshMiddlewareDeps {
	/** The `Set-Cookie` of a rotation the request made; reads, never starts a refresh. */
	refreshed(request: Request): Promise<string[]>;
	/** The name of the sealed session cookie. */
	sessionName(): Promise<string>;
}

/** The response, kept from every cache unless its policy already keeps it from the shared ones. */
function unshared(response: Response): Response {
	const policy = response.headers.get('Cache-Control') ?? '';
	const kept = policy
		.split(',')
		.some((d) => /^(private|no-store)$/i.test(d.trim()));
	if (!kept) response.headers.set('Cache-Control', 'private, no-store');
	return response;
}

/**
 * The root middleware of {@link clavixRoutes}: it awaits the rest of the chain, then
 * puts the cookies of a refresh the request made on the response it returns, a
 * thrown redirect or response included (React Router hands those to `next()` as
 * a response). It never starts a refresh and reads nothing from the issuer: a
 * request that did not read the session, or had none, is answered as it was.
 *
 * The response is left alone when it already sets the session cookie, either
 * because a route added the refreshed one by hand, or because it ends the
 * session (sign-out, an ended session): a refreshed cookie must never come after
 * the clearing one.
 *
 * A response it adds the cookie to is one user's: a `Cache-Control` a shared
 * cache could store it under becomes `private, no-store`.
 *
 * It answers what `next` answers, typed as such, so it fits React Router's
 * `MiddlewareFunction<Response>`.
 */
export function refreshMiddleware(deps: RefreshMiddlewareDeps) {
	return async <Result>(
		{ request }: { readonly request: Request },
		next: () => Promise<Result>,
	): Promise<Result> => {
		const result = await next();
		if (!(result instanceof Response)) return result;
		const cookies = await deps.refreshed(request);
		if (cookies.length === 0) return result;
		const prefix = `${await deps.sessionName()}=`;
		if (result.headers.getSetCookie().some((c) => c.startsWith(prefix))) {
			return result;
		}
		return unshared(appendSetCookies(result, cookies)) as Result;
	};
}
