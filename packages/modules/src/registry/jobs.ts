import type { Module, ModuleJob } from '../module';
import { ModuleGraphError } from './graph';
import { uniqueNames } from './readers';

export interface NamedJob {
	// `<module>.<job>`, the queue's name.
	name: string;
	module: string;
	job: ModuleJob;
}

// A qualified name two modules produce (`a.b` + `c`, `a` + `b.c`) is a
// `ModuleGraphError`: a host keys its queue on it.
export const jobsOf = (modules: readonly Module[]): NamedJob[] => {
	uniqueNames(
		modules,
		(module) =>
			Object.keys(module.jobs ?? {}).map((key) => `${module.name}.${key}`),
		'job',
	);
	return modules.flatMap((module) =>
		Object.entries(module.jobs ?? {}).map(([key, job]) => ({
			name: `${module.name}.${key}`,
			module: module.name,
			job,
		})),
	);
};

// Fails early when a module declares jobs the host has no queue for: throws
// a `ModuleGraphError` `modules.job-without-queue` naming each such module
// and its jobs, so the host matches on `code` instead of throwing a plain
// `Error`. `hasQueue` is the host's own lookup, by module name.
export const assertJobQueues = (
	jobs: readonly NamedJob[],
	hasQueue: (module: string) => boolean,
): void => {
	const missing = new Map<string, string[]>();
	for (const { module, name } of jobs) {
		if (hasQueue(module)) continue;
		missing.set(module, [...(missing.get(module) ?? []), name]);
	}
	if (missing.size === 0) return;
	throw new ModuleGraphError(
		'modules.job-without-queue',
		[...missing]
			.map(
				([module, names]) =>
					`module "${module}" has no queue for its jobs ${names.map((name) => `"${name}"`).join(', ')}`,
			)
			.join('; '),
	);
};
