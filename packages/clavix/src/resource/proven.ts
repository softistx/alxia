/**
 * The requests the `viewer` guard accepted: its DPoP proof was checked, and
 * its `jti` spent, on that very `Request` object. `streamViewer` trusts the
 * guard for a key-bound token only on one of these.
 */
export interface ProvenRequests {
	/** Remember a request the guard accepted. */
	prove(request: Request): void;
	/** `true` for a request the guard accepted. */
	has(request: Request): boolean;
}

export function provenRequests(): ProvenRequests {
	const proven = new WeakSet<Request>();
	return {
		prove: (request) => void proven.add(request),
		has: (request) => proven.has(request),
	};
}
