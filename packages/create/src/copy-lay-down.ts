import { join } from 'node:path';
import type { Template } from './args';
import { OVERRIDES, parseSource, readSource } from './copy-source';
import type { Manifest } from './registry';

/** The files of `template`'s sources laid down in order, and the manifest fields each adds. */
export async function layDown(
	template: Template,
	sources: readonly string[],
	root: string,
): Promise<{ merged: Map<string, string>; merges: Map<string, Manifest[]> }> {
	const merged = new Map<string, string>();
	const merges = new Map<string, Manifest[]>();
	for (const spec of sources) {
		const { dir, prefix } = parseSource(spec);
		const source = await readSource(join(root, dir), prefix);
		if (source.merge !== undefined) {
			const { path, fields } = source.merge;
			merges.set(path, [...(merges.get(path) ?? []), fields]);
		}
		for (const path of source.removes) {
			if (!merged.delete(path)) {
				throw new Error(
					`the ${template} template's ${spec} removes ${path}, which no earlier source stores`,
				);
			}
		}
		for (const path of source.overrides) {
			if (!merged.has(path)) {
				throw new Error(
					`the ${template} template's ${spec} overrides ${path}, which no earlier source stores`,
				);
			}
		}
		for (const [path, file] of source.files) {
			if (merged.has(path) && !source.overrides.includes(path)) {
				throw new Error(
					`the ${template} template's ${spec} stores ${path}, which an earlier source already stores: declare it in ${spec}/${OVERRIDES} to replace it`,
				);
			}
			merged.set(path, file);
		}
	}
	return { merged, merges };
}
