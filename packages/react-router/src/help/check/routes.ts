/** The part of React Router's `RouteConfigEntry` the check reads. */
export interface RouteEntry {
	readonly id?: string;
	readonly path?: string;
	readonly file: string;
	readonly index?: boolean;
	readonly children?: readonly RouteEntry[];
}

export interface FlatRoute {
	readonly id: string;
	/** A screen: a route with no children. Layouts are not screens. */
	readonly screen: boolean;
	/** The ids of the routes above it, root first (`root` included). */
	readonly ancestors: readonly string[];
}

/** React Router's route id: the entry's `id`, else its file without extension. */
export function routeId(entry: RouteEntry): string {
	if (entry.id) return entry.id;
	return entry.file.replace(/^\.?\//, '').replace(/\.[cm]?[jt]sx?$/, '');
}

/** Every route of a config, depth first; `root` is added as React Router does. */
export function flattenRoutes(entries: readonly RouteEntry[]): FlatRoute[] {
	const result: FlatRoute[] = [{ id: 'root', screen: false, ancestors: [] }];
	const walk = (list: readonly RouteEntry[], ancestors: readonly string[]) => {
		for (const entry of list) {
			const children = entry.children ?? [];
			const id = routeId(entry);
			result.push({ id, screen: children.length === 0, ancestors });
			walk(children, [...ancestors, id]);
		}
	};
	walk(entries, ['root']);
	return result;
}

/** `*` in an ignore pattern matches any run of characters. */
export function matchesIgnore(
	id: string,
	patterns: readonly string[],
): boolean {
	return patterns.some((pattern) =>
		new RegExp(
			`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`,
		).test(id),
	);
}
