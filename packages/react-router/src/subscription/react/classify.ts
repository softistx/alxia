export type EndKind =
	| { kind: 'stop' }
	| { kind: 'retry'; afterMs?: number | undefined };

type EndError = {
	httpStatus?: number;
	status?: number;
	body?: { retryAfter?: unknown } | null;
	errors?: { extensions?: { code?: string; retryAfter?: unknown } }[];
};

function retryAfterMs(error: EndError): number | undefined {
	const first = error.errors?.[0]?.extensions;
	const seconds = Number(first?.retryAfter ?? error.body?.retryAfter);
	return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

/**
 * What an ended stream calls for. A 401 always stops (the session is over,
 * with no reconnecting flicker). A refusal that repeating cannot change (any
 * other 4xx) stops. A 429 waits the `retryAfter` the proxy passes on. A
 * network error, a 5xx, an in-stream `realtime.session-ended` and a clean
 * complete retry.
 */
export function classifyEnd(error?: unknown): EndKind {
	if (error === undefined) return { kind: 'retry' };
	const e = error as EndError;
	const status = e.httpStatus ?? e.status;
	if (status === 401) return { kind: 'stop' };
	const code = e.errors?.[0]?.extensions?.code;
	if (code === 'realtime.session-ended' && (status ?? 200) < 400) {
		return { kind: 'retry' };
	}
	if (status === 429) return { kind: 'retry', afterMs: retryAfterMs(e) };
	if (status !== undefined && status >= 400 && status < 500) {
		return { kind: 'stop' };
	}
	return { kind: 'retry' };
}
