import { type OidcClient, OidcError, type OidcUser } from '../oidc';

/** What a request holds while it runs: the user read from its cookie, and the newest one after a refresh. */
export interface RequestState {
	user: OidcUser | null;
	latest: OidcUser | null;
	/** Why there is no user though the cookie is good: the issuer could not refresh it. */
	readonly unreachable?: OidcError;
}

/** `requireOidcUser` tells an ended session (a redirect) from an issuer that cannot answer. */
const readState = async (
	client: OidcClient,
	request: Request,
): Promise<RequestState> => {
	try {
		const user = await client.requireOidcUser(request);
		return { user, latest: user };
	} catch (error) {
		if (error instanceof Response) return { user: null, latest: null };
		if (error instanceof OidcError && error.transient) {
			return { user: null, latest: null, unreachable: error };
		}
		throw error;
	}
};

/** The request-scoped reads of the session, over one relying party. */
export function requestStates(oidc: () => Promise<OidcClient>) {
	const states = new WeakMap<Request, Promise<RequestState>>();
	return {
		/**
		 * The signed-in user of the request, read once per request. `null` without a
		 * cookie, or when a refresh failed on an ended access token; `unreachable`
		 * then says whether the issuer could not answer (the cookie is kept).
		 */
		of(request: Request): Promise<RequestState> {
			let state = states.get(request);
			if (!state) {
				state = oidc().then((client) => readState(client, request));
				states.set(request, state);
			}
			return state;
		},
		/**
		 * The `Set-Cookie` of a rotation this request made, `[]` when the cookie it
		 * came with is current. The first read may itself have rotated the tokens,
		 * so the newest user's cookie is returned whenever it has one (an
		 * unrefreshed user's headers are empty), without duplicates.
		 */
		async refreshed(request: Request): Promise<string[]> {
			const state = states.get(request);
			if (!state) return [];
			const { user, latest } = await state;
			const cookies = new Set<string>();
			for (const holder of [user, latest])
				for (const cookie of holder?.headers.getSetCookie() ?? [])
					cookies.add(cookie);
			return [...cookies];
		},
	};
}

/**
 * The response with `cookies` added to its `Set-Cookie`. A Response made by
 * `fetch` or `redirect()` may have immutable headers, so a new one is built
 * from it; the same response when there is nothing to add.
 */
export function appendSetCookies(
	response: Response,
	cookies: Iterable<string>,
): Response {
	const added = [...cookies];
	if (added.length === 0) return response;
	const headers = new Headers(response.headers);
	for (const cookie of added) headers.append('Set-Cookie', cookie);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}
