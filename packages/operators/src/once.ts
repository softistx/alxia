/** Runs `work` on the first call and hands every caller its promise; a failure is retried by the next call. */
export function once(work: () => Promise<void>): () => Promise<void> {
	let running: Promise<void> | undefined;
	return () => {
		running ??= work().catch((error: unknown) => {
			running = undefined;
			throw error;
		});
		return running;
	};
}
