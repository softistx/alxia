const credentials = /^(?:Bearer|DPoP)\s+(\S+)$/i;

/**
 * The requests the `viewer` guard accepted, with the token it accepted on
 * each: its DPoP proof was checked, and its `jti` spent, on that very
 * `Request` object. `streamViewer` trusts the guard for a key-bound token
 * only on one of these, and only for that same token.
 */
export interface ProvenRequests {
	/** Remember a request the guard accepted, with the token it carries. */
	prove(request: Request): void;
	/** `true` for a request the guard accepted with exactly this token. */
	has(request: Request, token: string): boolean;
}

export function provenRequests(): ProvenRequests {
	const proven = new WeakMap<Request, string>();
	return {
		prove(request) {
			const token = credentials.exec(
				request.headers.get('authorization') ?? '',
			)?.[1];
			if (token !== undefined) proven.set(request, token);
		},
		has: (request, token) => proven.get(request) === token,
	};
}
