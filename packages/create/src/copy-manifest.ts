import type { Manifest } from './registry';
import type { AlxiaPackage } from './versions';

/** A manifest a template stores, and the path it is written at. */
export const isManifest = (path: string) =>
	path === 'package.json' || path.endsWith('/package.json');

/**
 * Resolves every `workspace:` range of `manifest` a project could not
 * install: alxia's packages take their built range; a range naming one of
 * the project's own `siblings` stays, bun resolves it in the workspace.
 */
export function resolve(
	manifest: Manifest,
	alxia: Record<AlxiaPackage, string>,
): Manifest {
	const resolved: Manifest = { ...manifest };
	for (const field of ['dependencies', 'devDependencies'] as const) {
		const deps = manifest[field];
		if (deps === undefined) continue;
		resolved[field] = Object.fromEntries(
			Object.entries(deps).map(([pkg, range]) => [
				pkg,
				Object.hasOwn(alxia, pkg) ? alxia[pkg as AlxiaPackage] : range,
			]),
		);
	}
	return resolved;
}

/** `stored` with each of `merges`' fields added: an object field shallow-merged, sorted by key. */
export function mergeFields(
	stored: Manifest,
	merges: readonly Manifest[],
): Manifest {
	for (const merge of merges) {
		for (const [field, value] of Object.entries(merge)) {
			const held = stored[field];
			stored[field] =
				typeof value === 'object' && value !== null && !Array.isArray(value)
					? Object.fromEntries(
							Object.entries({
								...(held as object | undefined),
								...value,
							}).sort(([a], [b]) => a.localeCompare(b)),
						)
					: value;
		}
	}
	return stored;
}
