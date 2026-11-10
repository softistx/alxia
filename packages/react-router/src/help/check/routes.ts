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
}

/** React Router's route id: the entry's `id`, else its file without extension. */
export function routeId(entry: RouteEntry): string {
	if (entry.id) return entry.id;
	return entry.file.replace(/^\.?\//, '').replace(/\.[cm]?[jt]sx?$/, '');
}

/** Every route of a config, depth first; `root` is added as React Router does. */
export function flattenRoutes(entries: readonly RouteEntry[]): FlatRoute[] {
	const result: FlatRoute[] = [{ id: 'root', screen: false }];
	const walk = (list: readonly RouteEntry[]) => {
		for (const entry of list) {
			const children = entry.children ?? [];
			result.push({ id: routeId(entry), screen: children.length === 0 });
			walk(children);
		}
	};
	walk(entries);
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
