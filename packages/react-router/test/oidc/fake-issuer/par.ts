import type { IssuerCall, State } from './state';

/** The pushed authorization request endpoint. */
export const parEndpoint = (state: State) => (call: IssuerCall) => {
	if (state.parRefuses) {
		return Response.json({ error: 'invalid_request' }, { status: 400 });
	}
	state.pushed.push(call.body);
	return Response.json(
		{ request_uri: 'urn:par:abc', expires_in: 60 },
		{ status: 201 },
	);
};
