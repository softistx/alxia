import type { Module } from '../module';
import { jobsOf } from './jobs';
import {
	collectionsOf,
	coreCollectionsOf,
	emitsOf,
	permissionsOf,
} from './readers';

export type ModuleGraphErrorCode =
	| 'modules.duplicate-module'
	| 'modules.unknown-dependency'
	| 'modules.dependency-cycle'
	| 'modules.duplicate-declaration'
	| 'modules.job-without-queue';

// A registry that cannot be loaded or read: a module named twice, a
// dependency that is not registered, a cycle, a name two modules declare
// (a collection, a text, a permission, an emitted event type), a job whose
// module has no queue. `code` is
// stable and namespaced `modules.`, like every boot error of the kernel.
export class ModuleGraphError extends Error {
	constructor(
		readonly code: ModuleGraphErrorCode,
		message: string,
	) {
		super(message);
		this.name = 'ModuleGraphError';
	}
}

// Checks the list and returns it in dependency order (a module after
// everything it depends on, ties in list order).
export function resolveModules(list: readonly Module[]): readonly Module[] {
	const byName = new Map<string, Module>();
	for (const module of list) {
		if (byName.has(module.name)) {
			throw new ModuleGraphError(
				'modules.duplicate-module',
				`module "${module.name}" is registered twice`,
			);
		}
		byName.set(module.name, module);
	}
	for (const module of list) {
		for (const dependency of module.dependsOn ?? []) {
			if (!byName.has(dependency)) {
				throw new ModuleGraphError(
					'modules.unknown-dependency',
					`module "${module.name}" depends on "${dependency}", which is not registered`,
				);
			}
		}
	}
	const ordered: Module[] = [];
	const state = new Map<string, 'visiting' | 'done'>();
	const visit = (module: Module, path: readonly string[]) => {
		const seen = state.get(module.name);
		if (seen === 'done') return;
		if (seen === 'visiting') {
			const cycle = [...path.slice(path.indexOf(module.name)), module.name];
			throw new ModuleGraphError(
				'modules.dependency-cycle',
				`dependency cycle: ${cycle.join(' -> ')}`,
			);
		}
		state.set(module.name, 'visiting');
		for (const dependency of module.dependsOn ?? []) {
			visit(byName.get(dependency) as Module, [...path, module.name]);
		}
		state.set(module.name, 'done');
		ordered.push(module);
	};
	for (const module of list) visit(module, []);
	// Fails here rather than at the first reader that merges them.
	collectionsOf(ordered);
	coreCollectionsOf(ordered);
	permissionsOf(ordered);
	emitsOf(ordered);
	jobsOf(ordered);
	return ordered;
}
