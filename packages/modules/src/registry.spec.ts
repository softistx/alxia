import { describe, expect, test } from 'bun:test';
import { defineModule, type ModuleJob } from './module';
import {
	assertJobQueues,
	codesOf,
	collectionsOf,
	coreCollectionsOf,
	coreMigrationsOf,
	defaultGrantsOf,
	emitsOf,
	jobsOf,
	ModuleGraphError,
	migrationsOf,
	permissionsOf,
	resolveModules,
	resolversOf,
	textsOf,
	typeDefsOf,
} from './registry';

const m = (name: string, dependsOn: string[] = []) =>
	defineModule({ name, dependsOn });

describe('resolveModules', () => {
	test('orders a module after everything it depends on', () => {
		const names = resolveModules([
			m('invoicing', ['sales']),
			m('sales', ['pricing']),
			m('pricing'),
		]).map((module) => module.name);
		expect(names).toEqual(['pricing', 'sales', 'invoicing']);
	});

	test('keeps the list order between independent modules', () => {
		const names = resolveModules([m('b'), m('a'), m('c')]).map((x) => x.name);
		expect(names).toEqual(['b', 'a', 'c']);
	});

	test('refuses a dependency cycle, naming it', () => {
		expect(() =>
			resolveModules([m('a', ['b']), m('b', ['c']), m('c', ['a'])]),
		).toThrow('dependency cycle: a -> b -> c -> a');
		expect(() => resolveModules([m('a', ['a'])])).toThrow(
			'dependency cycle: a -> a',
		);
	});

	test('refuses a dependency that is not registered, naming both', () => {
		let error: unknown;
		try {
			resolveModules([m('sales', ['pricing'])]);
		} catch (caught) {
			error = caught;
		}
		expect(error).toBeInstanceOf(ModuleGraphError);
		expect((error as Error).message).toBe(
			'module "sales" depends on "pricing", which is not registered',
		);
	});

	test('refuses a module registered twice', () => {
		expect(() => resolveModules([m('a'), m('a')])).toThrow(
			'module "a" is registered twice',
		);
	});

	test('refuses a collection two modules declare, in either database', () => {
		const notes = {};
		expect(() =>
			resolveModules([
				defineModule({ name: 'a', collections: { notes } }),
				defineModule({ name: 'b', collections: { notes } }),
			]),
		).toThrow('collection "notes" is declared by two modules ("a" and "b")');
		expect(() =>
			resolveModules([
				defineModule({ name: 'a', coreCollections: { notes } }),
				defineModule({ name: 'b', coreCollections: { notes } }),
			]),
		).toThrow('core collection "notes" is declared by two modules');
	});
});

describe('the readers', () => {
	const job = (cron: string): ModuleJob => ({
		schedule: { cron, timezone: 'UTC' },
		attempts: 3,
		backoff: { base: '1m' },
		run: async () => undefined,
	});
	const list = resolveModules([
		defineModule({
			name: 'b',
			dependsOn: ['a'],
			typeDefs: ['type B'],
			codes: ['b.errors.y'],
			permissions: ['b:read'],
			defaultGrants: { admin: ['b:read'], viewer: ['b:read'] },
			texts: { en: { 'b.title': 'B' }, fr: { 'b.title': 'Bé' } },
			migrations: ['b1'],
			coreMigrations: ['cb1'],
			jobs: { sweep: job('0 3 * * *') },
			collections: { bs: 1 },
			coreCollections: { cores: 1 },
		}),
		defineModule({
			name: 'a',
			typeDefs: ['type A'],
			codes: ['a.errors.x'],
			permissions: ['a:read'],
			defaultGrants: { admin: ['a:read'] },
			texts: { en: { 'a.title': 'A' } },
			migrations: ['a1', 'a2'],
			coreMigrations: ['ca1'],
			collections: { as: 1 },
		}),
	]);

	test('gather type definitions and codes in dependency order', () => {
		expect(typeDefsOf(list)).toEqual(['type A', 'type B']);
		expect(codesOf(list)).toEqual(['a.errors.x', 'b.errors.y']);
	});

	test('resolver maps are listed in order, modules without any left out', () => {
		const a = { Query: { a: () => 1 } };
		const b = { Query: { b: () => 2 } };
		expect(
			resolversOf([
				defineModule({ name: 'a', resolvers: a }),
				defineModule({ name: 'none' }),
				defineModule({ name: 'b', resolvers: b }),
			]),
		).toEqual([a, b]);
	});

	test('permissions are listed in order, grants merged by role', () => {
		expect(permissionsOf(list)).toEqual(['a:read', 'b:read']);
		expect(defaultGrantsOf(list)).toEqual({
			admin: ['a:read', 'b:read'],
			viewer: ['b:read'],
		});
	});

	test('migrations follow dependsOn order', () => {
		expect(migrationsOf(list)).toEqual(['a1', 'a2', 'b1']);
		expect(coreMigrationsOf(list)).toEqual(['ca1', 'cb1']);
	});

	test('jobs are named <module>.<job>', () => {
		const [found, ...rest] = jobsOf(list);
		expect(rest).toEqual([]);
		expect(found?.name).toBe('b.sweep');
		expect(found?.module).toBe('b');
		expect(found?.job.schedule.cron).toBe('0 3 * * *');
	});

	test('texts merge by locale; a repeated key is refused', () => {
		expect(textsOf(list)).toEqual({
			en: { 'a.title': 'A', 'b.title': 'B' },
			fr: { 'b.title': 'Bé' },
		});
		expect(() =>
			textsOf([
				defineModule({ name: 'x', texts: { en: { k: '1' } } }),
				defineModule({ name: 'y', texts: { en: { k: '2' } } }),
			]),
		).toThrow('text (en) "k" is declared by two modules ("x" and "y")');
	});

	test('collections merge across modules', () => {
		expect(Object.keys(collectionsOf(list))).toEqual(['as', 'bs']);
		expect(Object.keys(coreCollectionsOf(list))).toEqual(['cores']);
	});
});

describe('boot errors share one shape: a namespaced code and a message', () => {
	const refusal = (fn: () => unknown) => {
		try {
			fn();
		} catch (error) {
			return error as ModuleGraphError;
		}
		throw new Error('did not throw');
	};

	test('each graph failure has its code', () => {
		expect(refusal(() => resolveModules([m('a'), m('a')])).code).toBe(
			'modules.duplicate-module',
		);
		expect(refusal(() => resolveModules([m('a', ['x'])])).code).toBe(
			'modules.unknown-dependency',
		);
		expect(
			refusal(() => resolveModules([m('a', ['b']), m('b', ['a'])])).code,
		).toBe('modules.dependency-cycle');
	});

	test('a permission two modules declare is refused, never merged', () => {
		const twice = [
			defineModule({ name: 'x', permissions: ['k:read'] }),
			defineModule({ name: 'y', permissions: ['k:read'] }),
		];
		const error = refusal(() => permissionsOf(twice));
		expect(error).toBeInstanceOf(ModuleGraphError);
		expect(error.code).toBe('modules.duplicate-declaration');
		expect(error.message).toBe(
			'permission "k:read" is declared by two modules ("x" and "y")',
		);
		expect(refusal(() => resolveModules(twice)).code).toBe(
			'modules.duplicate-declaration',
		);
	});

	test('a module listing a name twice is worded as such', () => {
		const error = refusal(() =>
			permissionsOf([
				defineModule({ name: 'x', permissions: ['k:read', 'k:read'] }),
			]),
		);
		expect(error.code).toBe('modules.duplicate-declaration');
		expect(error.message).toBe('module "x" lists permission "k:read" twice');
	});

	test('a job name two modules qualify the same way is refused', () => {
		const job: ModuleJob = {
			schedule: { cron: '* * * * *', timezone: 'UTC' },
			attempts: 1,
			backoff: { base: '1s' },
			run: async () => {},
		};
		const twice = [
			defineModule({ name: 'a.b', jobs: { c: job } }),
			defineModule({ name: 'a', jobs: { 'b.c': job } }),
		];
		const error = refusal(() => jobsOf(twice));
		expect(error).toBeInstanceOf(ModuleGraphError);
		expect(error.code).toBe('modules.duplicate-declaration');
		expect(error.message).toBe(
			'job "a.b.c" is declared by two modules ("a.b" and "a")',
		);
		expect(refusal(() => resolveModules(twice)).code).toBe(
			'modules.duplicate-declaration',
		);
	});

	test('a job whose module has no queue is refused', () => {
		const job: ModuleJob = {
			schedule: { cron: '* * * * *', timezone: 'UTC' },
			attempts: 1,
			backoff: { base: '1s' },
			run: async () => {},
		};
		const modules = [
			defineModule({ name: 'reports', jobs: { nightly: job, weekly: job } }),
			defineModule({ name: 'mail', jobs: { send: job } }),
			defineModule({ name: 'audit', jobs: { purge: job } }),
		];
		const queues = new Set(['mail']);
		const error = refusal(() =>
			assertJobQueues(jobsOf(modules), (module) => queues.has(module)),
		);
		expect(error).toBeInstanceOf(ModuleGraphError);
		expect(error.code).toBe('modules.job-without-queue');
		expect(error.message).toBe(
			'module "reports" has no queue for its jobs "reports.nightly", "reports.weekly"; module "audit" has no queue for its jobs "audit.purge"',
		);
		expect(() => assertJobQueues(jobsOf(modules), () => true)).not.toThrow();
		expect(() => assertJobQueues([], () => false)).not.toThrow();
	});

	test('an event type two modules emit is refused', () => {
		const twice = [
			defineModule({ name: 'x', emits: ['x.a.b'] }),
			defineModule({ name: 'y', emits: ['x.a.b'] }),
		];
		const error = refusal(() => emitsOf(twice));
		expect(error.code).toBe('modules.duplicate-declaration');
		expect(error.message).toBe(
			'event type "x.a.b" is declared by two modules ("x" and "y")',
		);
		expect(refusal(() => resolveModules(twice)).code).toBe(
			'modules.duplicate-declaration',
		);
	});

	test('emitsOf lists each type with its module, in declaration order', () => {
		const owners = emitsOf([
			defineModule({ name: 'x', emits: ['x.a.b', 'x.a.c'] }),
			defineModule({ name: 'y', emits: ['y.a.b'] }),
		]);
		expect([...owners]).toEqual([
			['x.a.b', 'x'],
			['x.a.c', 'x'],
			['y.a.b', 'y'],
		]);
	});
});
