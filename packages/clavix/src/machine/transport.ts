import { ClavixMachineError } from './errors';
import type { ProofMaker } from './proof';

export interface Transport {
	/**
	 * One request, with a DPoP proof when the client uses them. A server's
	 * `use_dpop_nonce` is answered once with the nonce it gave, which is kept
	 * for the next request.
	 */
	send(
		url: string,
		init: { method: string; headers: Record<string, string>; body: string },
		accessToken?: string,
	): Promise<Response>;
}

/** What `Retry-After` asks, in milliseconds (seconds only), or `undefined`. */
export function retryAfterOf(response: Response): number | undefined {
	const seconds = Number(response.headers.get('retry-after'));
	return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

async function wantsNonce(response: Response): Promise<boolean> {
	if (response.headers.get('dpop-nonce') === null) return false;
	if (response.status === 401) {
		return /use_dpop_nonce/.test(
			response.headers.get('www-authenticate') ?? '',
		);
	}
	if (response.status !== 400) return false;
	const body: unknown = await response
		.clone()
		.json()
		.catch(() => null);
	return (
		typeof body === 'object' &&
		body !== null &&
		'error' in body &&
		body.error === 'use_dpop_nonce'
	);
}

export function transportOf(options: {
	readonly fetch: typeof fetch;
	readonly proofs: ProofMaker | undefined;
	readonly timeoutMs: number;
}): Transport {
	const { proofs } = options;
	const nonces = new Map<string, string>();
	return {
		async send(url, init, accessToken) {
			const once = async (): Promise<Response> => {
				const key = new URL(url).origin;
				const headers = { ...init.headers };
				if (proofs !== undefined) {
					const nonce = nonces.get(key);
					headers['dpop'] = await proofs.proof({
						method: init.method,
						url,
						...(accessToken === undefined ? {} : { accessToken }),
						...(nonce === undefined ? {} : { nonce }),
					});
				}
				const response = await options.fetch(url, {
					...init,
					headers,
					redirect: 'error',
					signal: AbortSignal.timeout(options.timeoutMs),
				});
				const given = response.headers.get('dpop-nonce');
				if (given !== null) nonces.set(key, given);
				return response;
			};
			try {
				const first = await once();
				return proofs !== undefined && (await wantsNonce(first))
					? await once()
					: first;
			} catch (error) {
				if (error instanceof ClavixMachineError) throw error;
				throw new ClavixMachineError('unreachable');
			}
		},
	};
}
