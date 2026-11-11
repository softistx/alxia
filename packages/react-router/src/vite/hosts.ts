/**
 * The hosts `alxia()` adds to Vite's `server.allowedHosts` and
 * `preview.allowedHosts`: the `allowedHosts` option and the comma-separated
 * `DEV_ALLOWED_HOSTS` variable.
 */

/** A comma-separated list: trimmed, empty entries dropped. */
export function parseHosts(value: string | undefined): string[] {
	if (value === undefined) return [];
	return value
		.split(',')
		.map((host) => host.trim())
		.filter((host) => host !== '');
}

/** The option's hosts and the variable's, once each. */
export function wantedHosts(
	option: readonly string[] | undefined,
	env: string | undefined,
): string[] {
	const all = [...(option ?? []), ...parseHosts(env)]
		.map((host) => host.trim())
		.filter((host) => host !== '');
	return [...new Set(all)];
}

/**
 * The hosts to merge into an app's own `allowedHosts` (Vite concatenates
 * arrays): none when nothing is wanted or the app allows every host
 * (`true`), and never `true` itself.
 */
export function hostsToAdd(
	existing: true | readonly string[] | undefined,
	wanted: readonly string[],
): string[] | undefined {
	if (existing === true || wanted.length === 0) return undefined;
	const have = new Set(existing ?? []);
	const added = wanted.filter((host) => !have.has(host));
	return added.length === 0 ? undefined : added;
}
