/** The highest version seen per key: an event below it is stale. */
export function createVersions() {
	const seen = new Map<string, number>();
	return {
		/** True (and remembered) unless `version` is below the highest seen for `key`. */
		accept(key: string, version: number): boolean {
			const highest = seen.get(key);
			if (highest !== undefined && version < highest) return false;
			seen.set(key, Math.max(version, highest ?? version));
			return true;
		},
	};
}
