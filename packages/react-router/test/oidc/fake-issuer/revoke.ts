import type { IssuerCall, State } from './state';

/** The revocation endpoint. */
export const revokeEndpoint = (state: State) => (call: IssuerCall) => {
	state.revokeCalls.push({
		...call,
		auth: call.headers['authorization'] ?? null,
	});
	return new Response(null, { status: state.revokeStatus });
};
