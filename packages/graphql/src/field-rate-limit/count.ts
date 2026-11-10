import {
	type DocumentNode,
	type FragmentDefinitionNode,
	print,
	type SelectionSetNode,
} from 'graphql';

/** How a field was selected: how many times, and under how many distinct response keys and arguments. */
export interface Selected {
	count: number;
	readonly distinct: Set<string>;
}

type Counts = Map<string, Selected>;

/**
 * `distinct` only has to tell one path from two or more (`single`), so it is
 * built for the `singles` alone and holds at most 2 paths. That is sound: a
 * set of 2 or more distinct relative paths stays that after any prefix; a
 * union of sets cut to 2 has 2 or more elements whenever the true union does
 * (one input already has 2, or all have at most 1 and are exact). A document
 * whose fragments fan out (`{ x: y { ...F1 } z: y { ...F1 } }` down forty
 * levels) has 2^40 paths, and costs a few set entries here.
 *
 * How many times each of `names` is selected by `selections`, fragments
 * expanded. Counted per selection in the document, as written: a list
 * parent costs 1 however long the list, `@skip` and `@include` are not
 * evaluated, selections that merge at execution (the same alias twice) still
 * count each, and a field matches by name alone, on any type. A fragment is
 * walked once, so a document whose fragments spread each other many times
 * is counted in linear time. `distinct` holds each selection's response key
 * and arguments, so a field written twice the same way is one, under the same parents (the response keys and arguments above it).
 */
export function countSelections(
	document: DocumentNode,
	selections: SelectionSetNode,
	names: ReadonlySet<string>,
	singles: ReadonlySet<string> = new Set(),
): Counts {
	const fragments = new Map<string, FragmentDefinitionNode>();
	for (const definition of document.definitions) {
		if (definition.kind === 'FragmentDefinition') {
			fragments.set(definition.name.value, definition);
		}
	}
	const done = new Map<string, Counts>();
	const active = new Set<string>();
	const walk = (set: SelectionSetNode): Counts => {
		const counts: Counts = new Map();
		// `from` merged in, each key under `under`: the path of the response
		// keys and arguments above it, which a fragment holds relative to itself.
		const add = (from: Counts, under = '') => {
			for (const [name, selected] of from) {
				const own = counts.get(name) ?? { count: 0, distinct: new Set() };
				own.count += selected.count;
				for (const one of selected.distinct) {
					if (own.distinct.size >= 2) break;
					own.distinct.add(under + one);
				}
				counts.set(name, own);
			}
		};
		for (const selection of set.selections) {
			if (selection.kind === 'Field') {
				const name = selection.name.value;
				const written = `${selection.alias?.value ?? name}(${(
					selection.arguments ?? []
				)
					.map((argument) => print(argument))
					.sort()
					.join(',')})`;
				if (names.has(name)) {
					const own = counts.get(name) ?? { count: 0, distinct: new Set() };
					own.count += 1;
					if (singles.has(name) && own.distinct.size < 2)
						own.distinct.add(written);
					counts.set(name, own);
				}
				if (selection.selectionSet) {
					add(walk(selection.selectionSet), `${written}/`);
				}
			} else if (selection.kind === 'InlineFragment') {
				add(walk(selection.selectionSet));
			} else {
				const name = selection.name.value;
				const fragment = fragments.get(name);
				if (fragment === undefined || active.has(name)) continue;
				let own = done.get(name);
				if (own === undefined) {
					active.add(name);
					own = walk(fragment.selectionSet);
					active.delete(name);
					done.set(name, own);
				}
				add(own);
			}
		}
		return counts;
	};
	return walk(selections);
}
