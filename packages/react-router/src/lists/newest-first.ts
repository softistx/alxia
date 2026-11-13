/** Newest first by `createdAt`, without touching the input: what `oauthGrants` and `apiKeys` list. */
export function newestFirst<T extends { createdAt: string }>(
	items: readonly T[],
): T[] {
	return [...items].sort(
		(a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
	);
}
