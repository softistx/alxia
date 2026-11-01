import { relative } from 'node:path';
import { deepest } from './boundaries-resolve';

// The rule broken when `file` imports `target` across the ordered `chains` of
// layers (absolute folders, lowest first), or undefined.
export function layerRule(
	chains: readonly (readonly string[])[],
	file: string,
	target: string,
	root?: string,
): string | undefined {
	const label = (dir: string) => (root ? relative(root, dir) : dir);
	for (const dirs of chains) {
		const own = deepest(dirs, file);
		const other = deepest(dirs, target);
		if (own && other && dirs.indexOf(other) > dirs.indexOf(own)) {
			return `layer "${label(own)}" may not import layer "${label(other)}"`;
		}
	}
	return undefined;
}
