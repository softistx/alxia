import type { Proofs, State } from './state';

export const plain = (headers: Headers) =>
	Object.fromEntries(headers.entries()) as Record<string, string>;

export const needNonce = (nonce: string, status: 400 | 401) =>
	status === 400
		? Response.json(
				{ error: 'use_dpop_nonce' },
				{ status, headers: { 'DPoP-Nonce': nonce } },
			)
		: new Response(null, {
				status,
				headers: {
					'WWW-Authenticate': 'DPoP error="use_dpop_nonce"',
					'DPoP-Nonce': nonce,
				},
			});

/** The API: records the call, asks for a nonce when the state says so. */
export const resourceEndpoint =
	(state: State, proofClaims: Proofs) =>
	async (input: string, init: RequestInit | undefined) => {
		const headers = plain(new Headers(init?.headers));
		const claims = await proofClaims(headers['dpop']);
		state.resource.push({
			url: input,
			method: init?.method ?? 'GET',
			authorization: headers['authorization'] ?? null,
			claims,
			headers,
		});
		if (state.neverSatisfied) {
			return needNonce(`n-${state.resource.length}`, 401);
		}
		if (state.resourceNonce && claims?.['nonce'] !== state.resourceNonce) {
			return needNonce(state.resourceNonce, 401);
		}
		return Response.json({ ok: true });
	};
