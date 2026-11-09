export const BACKOFF_MIN_MS = 1000;
export const BACKOFF_MAX_MS = 30_000;

/**
 * The wait before reconnect number `attempt` (0 first): 1 s doubling to 30 s,
 * then spread by `random` (0..1) over its upper half.
 */
export function backoffDelay(attempt: number, random: number): number {
	const base = Math.min(BACKOFF_MAX_MS, BACKOFF_MIN_MS * 2 ** attempt);
	return Math.round(base * (0.5 + random * 0.5));
}
