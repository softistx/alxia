import { dpopFetch, type OidcClient, OidcError, type OidcUser } from '../oidc';
import { isPrefetch } from '../prefetch';
import { dontReuse } from '../prefetch-cache';
import { assertApiUrl, type Send } from './api-url';
import type { RequestState } from './state';

/**
 * The session ended and cannot be refreshed: the visitor signs in again.
 * `answer` is what the request gets for it (a redirect to sign-in for a GET, a
 * 401 `session-expired` otherwise); throw it where a GraphQL client would turn
 * any error from `fetch` into a 503, and answer `answer` from the route.
 */
export class SessionExpired extends Error {
	override readonly name = 'SessionExpired';
	constructor(
		message: string,
		readonly answer: Response,
	) {
		super(message);
		expiredAnswers.add(answer);
	}
}

const expiredAnswers = new WeakSet<object>();

/** The ending a request met, whatever a client did with the error it was thrown through. */
const endings = new WeakMap<Request, SessionExpired>();

/** The `SessionExpired` the calls of `request` met, if any. */
export const endedOf = (request: Request): SessionExpired | undefined =>
	endings.get(request);

/** The outage a request met, kept like an ending: a client may swallow or wrap it. */
const outages = new WeakMap<Request, OidcError>();

/** The transient `OidcError` the calls of `request` met, if any. */
export const outageOf = (request: Request): OidcError | undefined =>
	outages.get(request);

/** Whether a thrown value is the answer of an ended session (what a route may rethrow for a `SessionExpired`). */
export const isExpiredAnswer = (value: unknown): value is Response =>
	typeof value === 'object' && value !== null && expiredAnswers.has(value);

/**
 * A `fetch` for the calls of one request to the API, as the signed-in user:
 * `Authorization: DPoP` and a proof for the URL given (the public one), the
 * nonce retry, a refresh before the token ends, and, on a 401 that remains,
 * one forced refresh and one retry. A refresh the issuer refuses throws
 * `SessionExpired` carrying `expired()`; one it could not answer throws the
 * transient `OidcError`, and the session is kept. Any other answer (a 503 included) is
 * returned as it is: an unreachable API is never a sign-out. A URL outside
 * the API's two addresses throws `ClavixOriginError` before anything is signed.
 */
export function sender(
	oidc: () => Promise<OidcClient>,
	stateOf: (request: Request) => Promise<RequestState>,
	request: Request,
	expired: () => Response,
	urls: { readonly publicBase: string; readonly internalBase: string },
): Send {
	const ended = (reason: string) => {
		const error = new SessionExpired(reason, expired());
		endings.set(request, error);
		return error;
	};
	// A refusal ends the session; an issuer that cannot answer does not, and is remembered.
	const asEnding = (error: unknown) => {
		if (!(error instanceof OidcError)) return error;
		if (!error.transient) return ended(error.code);
		outages.set(request, error);
		return error;
	};
	return async (input, init) => {
		// A DPoP-bound token is only ever signed for the API's own addresses.
		assertApiUrl(input, urls);
		const client = await oidc();
		const state = await stateOf(request);
		if (!state.latest) {
			if (state.unreachable) throw asEnding(state.unreachable);
			throw ended('no session');
		}
		const attempt = (user: OidcUser) =>
			dpopFetch(client, user, {
				onUser: (next) => {
					state.latest = next;
				},
				// A redirect is never followed: it could carry the proof to another origin.
			})(input, { ...init, redirect: 'manual' });
		let response: Response;
		try {
			response = await attempt(state.latest);
		} catch (error) {
			throw asEnding(error);
		}
		if (response.status !== 401) return response;
		// A prefetch never refreshes: the 401 stands, and the click asks again.
		if (isPrefetch(request)) {
			dontReuse();
			return response;
		}
		try {
			const failures: OidcError[] = [];
			const refreshed = await client.refresh(state.latest, {
				force: true,
				onFailure: (failure) => failures.push(failure),
			});
			// A refresh that failed while the access token still looks valid gives the same user
			// back; the API just refused it, so that is an ended session, unless the issuer
			// could not answer.
			if (refreshed === state.latest) {
				throw (
					failures.find((failure) => failure.transient) ??
					ended('refresh-failed')
				);
			}
			state.latest = refreshed;
		} catch (error) {
			throw asEnding(error);
		}
		return attempt(state.latest);
	};
}
