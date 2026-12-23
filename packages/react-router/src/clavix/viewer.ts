import type { Send } from './api-url';
import { endedOf, outageOf, SessionExpired } from './send';

/**
 * `viewer(request, load)`: the app's own `load(send)` (its GraphQL query for
 * the signed-in user) run once per request, so the middleware plumbing is not
 * the app's. No session cookie gives `null` without calling `load`. A session
 * that ended throws the request's answer (what a router turns into the
 * redirect to sign-in): both when `load` throws the `SessionExpired`, and when
 * a GraphQL client swallowed it into an error of its own or a `null`. An issuer
 * that could not answer throws the transient `OidcError` the same way, so an
 * outage is never read as a signed-out visitor. The answer is kept per request
 * and per `load` function.
 */
export function viewers(
	hasSession: (request: Request) => Promise<boolean>,
	sendOf: (request: Request) => Send,
) {
	// Per request, then per `load`: another query on the same request is run.
	const cache = new WeakMap<Request, WeakMap<object, Promise<unknown>>>();
	return <T>(
		request: Request,
		load: (send: Send) => Promise<T | null>,
	): Promise<T | null> => {
		const loads = cache.get(request) ?? new WeakMap<object, Promise<unknown>>();
		cache.set(request, loads);
		const hit = loads.get(load);
		if (hit) return hit as Promise<T | null>;
		const run = (async () => {
			if (!(await hasSession(request))) return null;
			let viewer: T | null;
			try {
				viewer = await load(sendOf(request));
			} catch (error) {
				const ended =
					error instanceof SessionExpired ? error : endedOf(request);
				if (ended) throw ended.answer;
				throw outageOf(request) ?? error;
			}
			const ended = endedOf(request);
			if (ended) throw ended.answer;
			const outage = outageOf(request);
			if (outage) throw outage;
			return viewer;
		})();
		loads.set(load, run);
		// A failure is not kept: the next read of the same request tries again.
		run.catch(() => loads.delete(load));
		return run;
	};
}
