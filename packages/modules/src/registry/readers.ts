import type { Module } from '../module';
import type { SlotOf } from '../types';
import { ModuleGraphError } from './graph';

export function mergeRecords<T>(
	modules: readonly Module[],
	pick: (module: Module) => Readonly<Record<string, T>> | undefined,
	what: string,
): Record<string, T> {
	const merged: Record<string, T> = {};
	const owner = new Map<string, string>();
	for (const module of modules) {
		for (const [key, value] of Object.entries(pick(module) ?? {})) {
			if (key in merged) {
				throw new ModuleGraphError(
					'modules.duplicate-declaration',
					`${what} "${key}" is declared by two modules ("${owner.get(key)}" and "${module.name}")`,
				);
			}
			merged[key] = value;
			owner.set(key, module.name);
		}
	}
	return merged;
}

export const typeDefsOf = (modules: readonly Module[]): string[] =>
	modules.flatMap((module) => module.typeDefs ?? []);

// The modules' resolver maps, in order, those without resolvers left out.
// Typed by the registered `resolvers` slot, so a graxia `createSchema()`
// takes the array as is: `resolvers: resolversOf(modules)`.
export const resolversOf = (
	modules: readonly Module[],
): SlotOf<'resolvers', Readonly<Record<string, unknown>>>[] =>
	modules.flatMap(
		(module): SlotOf<'resolvers', Readonly<Record<string, unknown>>>[] =>
			module.resolvers ? [module.resolvers] : [],
	);

export const codesOf = (modules: readonly Module[]): string[] =>
	modules.flatMap((module) => module.codes ?? []);

// Declares `what` once per name: a second module naming it is refused.
export function uniqueNames(
	modules: readonly Module[],
	pick: (module: Module) => readonly string[] | undefined,
	what: string,
): Map<string, string> {
	const owner = new Map<string, string>();
	for (const module of modules) {
		for (const name of pick(module) ?? []) {
			const first = owner.get(name);
			if (first !== undefined) {
				throw new ModuleGraphError(
					'modules.duplicate-declaration',
					first === module.name
						? `module "${module.name}" lists ${what} "${name}" twice`
						: `${what} "${name}" is declared by two modules ("${first}" and "${module.name}")`,
				);
			}
			owner.set(name, module.name);
		}
	}
	return owner;
}

// Every permission once, in the order the modules declare them. A permission
// two modules declare is a `ModuleGraphError`, never merged silently.
export const permissionsOf = (modules: readonly Module[]): string[] => [
	...uniqueNames(modules, (module) => module.permissions, 'permission').keys(),
];

// The event types the modules emit, by owning module, in declaration order. A
// type two modules declare is a `ModuleGraphError`.
export const emitsOf = (modules: readonly Module[]): Map<string, string> =>
	uniqueNames(modules, (module) => module.emits, 'event type');

// The permissions each role holds by default, across modules.
export function defaultGrantsOf(
	modules: readonly Module[],
): Record<string, string[]> {
	const grants: Record<string, Set<string>> = {};
	for (const module of modules) {
		for (const [role, permissions] of Object.entries(
			module.defaultGrants ?? {},
		)) {
			const held = grants[role] ?? new Set<string>();
			for (const permission of permissions) held.add(permission);
			grants[role] = held;
		}
	}
	return Object.fromEntries(
		Object.entries(grants).map(([role, held]) => [role, [...held]]),
	);
}

export const collectionsOf = (
	modules: readonly Module[],
): Record<string, SlotOf<'collection', unknown>> =>
	mergeRecords(modules, (module) => module.collections, 'collection');

export const coreCollectionsOf = (
	modules: readonly Module[],
): Record<string, SlotOf<'collection', unknown>> =>
	mergeRecords(modules, (module) => module.coreCollections, 'core collection');

// Migrations in the list's order: given a resolved list, a module's come after
// those of everything it depends on.
export const coreMigrationsOf = (
	modules: readonly Module[],
): SlotOf<'migration', unknown>[] =>
	modules.flatMap((module) => module.coreMigrations ?? []);

export const migrationsOf = (
	modules: readonly Module[],
): SlotOf<'migration', unknown>[] =>
	modules.flatMap((module) => module.migrations ?? []);

// Texts merged by locale. A key two modules give for one locale is refused.
export function textsOf(
	modules: readonly Module[],
): Record<string, Record<string, string>> {
	const locales = new Set(
		modules.flatMap((module) => Object.keys(module.texts ?? {})),
	);
	const merged: Record<string, Record<string, string>> = {};
	for (const locale of locales) {
		merged[locale] = mergeRecords(
			modules,
			(module) => module.texts?.[locale],
			`text (${locale})`,
		);
	}
	return merged;
}
