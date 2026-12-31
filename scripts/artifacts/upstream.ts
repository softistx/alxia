/**
 * Failures under `nodenext` that are a dependency's fault and that nothing
 * here can fix: `@softistx` packages of other repositories whose published
 * declarations still have extensionless imports. Each entry goes away with
 * its issue.
 */

/** Consumer-check diagnostics: each names its files, its codes and its issue. */
const DIAGNOSTICS = [
	// Temporary, until softistx/di#45.
	/node_modules\/@softistx\/di\/dist\/[^(]+\.d\.ts\(\d+,\d+\): error TS2834: /,
	// Temporary, until softistx/captcha#7.
	/node_modules\/@softistx\/captcha\/dist\/[^(]+\.d\.ts\(\d+,\d+\): error TS2834: /,
	// Temporary, until softistx/sql#70: its own files, then alxia-operators'
	// declarations, where the names it re-exports are missing.
	/node_modules\/@softistx\/sql\/dist\/[^(]+\.d\.ts\(\d+,\d+\): error TS2834: /,
	/node_modules\/@softistx\/alxia-operators\/dist\/sql\/[^(]+\.d\.ts\(\d+,\d+\): error TS(2305|2694): .*@softistx\/sql\b/,
];

/** Whether a diagnostic line is one of the known upstream ones. */
export function isUpstream(line: string): boolean {
	return DIAGNOSTICS.some((known) => known.test(line));
}

/**
 * Packages whose fixtures are not compiled under `nodenext`: what they infer
 * comes from a dependency whose types are lost there.
 */
export const UPSTREAM_FIXTURES: Readonly<Record<string, string>> = {
	// Temporary, until softistx/di#45: `container` is `any` under nodenext.
	'@softistx/alxia-di': 'softistx/di#45',
};
