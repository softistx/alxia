import type { Fetcher } from './flow';

/** The statuses a `Response` must be built without a body for. */
const BODILESS = new Set([101, 204, 205, 304]);

/** The answer with its body already read, so that a deadline covers it too. */
const buffered = async (response: Response): Promise<Response> => {
	const body = await response.arrayBuffer();
	return new Response(BODILESS.has(response.status) ? null : body, {
		status: response.status,
		headers: response.headers,
	});
};

/**
 * `fetcher` with a deadline on each call, its body included, combined with the
 * caller's signal. For the issuer's endpoints only: their answers are small, and
 * are read whole.
 */
export function deadlined(fetcher: Fetcher, timeoutMs: number): Fetcher {
	return (input, init) => {
		const timeout = AbortSignal.timeout(timeoutMs);
		const signal = init?.signal
			? AbortSignal.any([init.signal, timeout])
			: timeout;
		// The race also ends a fetcher that ignores the signal.
		const aborted = new Promise<never>((_, reject) => {
			if (signal.aborted) reject(signal.reason);
			signal.addEventListener('abort', () => reject(signal.reason), {
				once: true,
			});
		});
		aborted.catch(() => undefined);
		return Promise.race([
			fetcher(input, { ...init, signal }).then(buffered),
			aborted,
		]);
	};
}
