import { describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertBoundaries, boundaryViolations, importsOf } from './boundaries';
import { defineModule } from './module';

const registry = [
	defineModule({ name: 'pricing' }),
	defineModule({ name: 'sales', dependsOn: ['pricing'] }),
	defineModule({ name: 'reports' }),
];
const at = (path: string) => `/app/src/modules/${path}`;
const options = { modulesRoot: '/app/src/modules', surface: 'public' };
const check = (files: Record<string, string>) =>
	boundaryViolations(files, registry, options);

describe('importsOf', () => {
	test('sees plain, type-only, re-exported, side-effect and dynamic imports', () => {
		const text = [
			'import a from "./a";',
			'import type { T } from "./b";',
			'export { c } from "./c";',
			'export type { D } from "./d";',
			'import "./e";',
			'const f = await import("./f");',
			'import { type G } from "g";',
		].join('\n');
		expect(importsOf(text).sort()).toEqual(
			['./a', './b', './c', './d', './e', './f', 'g'].sort(),
		);
	});
});

describe('boundaryViolations', () => {
	test('passes a module using its own files and a declared public surface', () => {
		expect(
			check({
				[at('sales/a.ts')]:
					'import "./b"; import "../pricing/public"; import "../shared/x";',
			}),
		).toEqual([]);
	});

	test('flags a module reaching inside another', () => {
		const [found] = check({
			[at('sales/a.ts')]: 'import "../pricing/prices";',
		});
		expect(found?.rule).toBe('only via public.ts');
	});

	test('flags a type-only import of an internal', () => {
		expect(
			check({
				[at('sales/a.ts')]: 'import type { P } from "../pricing/model";',
			}),
		).toHaveLength(1);
	});

	test('flags the public surface of a module not in dependsOn', () => {
		const [found] = check({
			[at('sales/a.ts')]: 'import "../reports/public";',
		});
		expect(found?.rule).toBe('not in dependsOn');
	});

	test('skips spec files and folders that are not modules', () => {
		expect(
			check({
				[at('sales/a.spec.ts')]: 'import "../reports/internal";',
				[at('shared/x.ts')]: 'import "../sales/internal";',
			}),
		).toEqual([]);
	});
});

describe('assertBoundaries', () => {
	const project = async (files: Record<string, string>) => {
		const root = await mkdtemp(join(tmpdir(), 'alxia-modules-'));
		for (const [path, text] of Object.entries(files)) {
			await mkdir(join(root, path, '..'), { recursive: true });
			await writeFile(join(root, path), text);
		}
		return root;
	};

	test('passes a clean project', async () => {
		const root = await project({
			'src/modules/sales/a.ts': 'import "../pricing/public";',
			'src/modules/pricing/public.ts': 'export const x = 1;',
		});
		try {
			await assertBoundaries(registry, 'src/modules/**/*.ts', { root });
		} finally {
			await rm(root, { recursive: true });
		}
	});

	test('throws listing each violation of a broken project', async () => {
		const root = await project({
			'src/modules/sales/a.ts': 'import "../pricing/prices";',
			'src/modules/pricing/b.ts': 'import "../sales/public";',
		});
		try {
			await expect(
				assertBoundaries(registry, 'src/modules/**/*.ts', { root }),
			).rejects.toThrow(/module boundaries broken:[\s\S]*pricing\/prices/);
		} finally {
			await rm(root, { recursive: true });
		}
	});
});

describe('several roots, layers and aliases', () => {
	const kernel = '/app/src/kernel';
	const modules = '/app/src/modules';
	const multi = {
		roots: [
			{ dir: kernel, surface: 'index' },
			{ dir: modules, surface: 'public' },
		],
		layers: [[kernel, modules]],
		aliases: { '@/': '/app/src/' },
		root: '/app',
	};
	const run = (files: Record<string, string>, extra = {}) =>
		boundaryViolations(files, registry, { ...multi, ...extra });

	test('follows an alias import into another module', () => {
		const [found] = run({
			[at('sales/a.ts')]: 'import "@/modules/pricing/prices";',
		});
		expect(found).toEqual({
			file: at('sales/a.ts'),
			imported: '@/modules/pricing/prices',
			rule: 'only via public.ts',
		});
	});

	test('accepts an alias import of a declared surface', () => {
		expect(
			run({ [at('sales/a.ts')]: 'import "@/modules/pricing/public";' }),
		).toEqual([]);
	});

	test('refuses the kernel importing a module, by alias or relative', () => {
		const found = run({
			[`${kernel}/users/service.ts`]: 'import "@/modules/pricing/public";',
			[`${kernel}/users/b.ts`]: 'import "../../modules/pricing/public";',
		});
		expect(found.map((v) => v.rule)).toEqual([
			'layer "src/kernel" may not import layer "src/modules"',
			'layer "src/kernel" may not import layer "src/modules"',
		]);
		expect(found[0]?.file).toBe(`${kernel}/users/service.ts`);
		expect(found[0]?.imported).toBe('@/modules/pricing/public');
	});

	test('lets a module import the kernel (lower layer)', () => {
		expect(
			run({ [at('sales/a.ts')]: 'import "@/kernel/users/service";' }),
		).toEqual([]);
	});

	test('holds each root to its own surface', () => {
		const files = {
			[`${kernel}/billing/a.ts`]: 'import "./x"; import "../users/index";',
			[`${kernel}/users/b.ts`]: 'import "../billing/a";',
		};
		const reg = [
			defineModule({ name: 'billing' }),
			defineModule({ name: 'users' }),
		];
		const found = boundaryViolations(files, reg, multi);
		expect(found).toEqual([
			{
				file: `${kernel}/billing/a.ts`,
				imported: '../users/index',
				rule: 'not in dependsOn',
			},
			{
				file: `${kernel}/users/b.ts`,
				imported: '../billing/a',
				rule: 'only via index.ts',
			},
		]);
	});

	test('the single-root form is unchanged', () => {
		expect(
			boundaryViolations(
				{ [at('sales/a.ts')]: 'import "../pricing/prices";' },
				registry,
				options,
			)[0]?.rule,
		).toBe('only via public.ts');
	});

	test('the longest alias prefix wins', () => {
		const found = run(
			{ [at('sales/a.ts')]: 'import "@/m/pricing/prices";' },
			{ aliases: { '@/': '/app/src/', '@/m/': '/app/src/modules/' } },
		);
		expect(found.map((v) => v.rule)).toEqual(['only via public.ts']);
	});

	test('an alias matches at a slash boundary only', () => {
		const found = run(
			{
				[at('sales/a.ts')]:
					'import "@nxgt/x"; import "@/modules/pricing/prices";',
			},
			{ aliases: { '@': '/app/src' } },
		);
		expect(found.map((v) => v.imported)).toEqual(['@/modules/pricing/prices']);
	});

	test('ignores a bare import that is no alias', () => {
		expect(
			run({
				[at('sales/a.ts')]: 'import "zod"; import "~/modules/pricing/x";',
			}),
		).toEqual([]);
	});

	test('takes layers as a list of lists', () => {
		const [found] = run(
			{ [`${kernel}/a.ts`]: 'import "../modules/pricing/public";' },
			{ layers: [[kernel, modules]] },
		);
		expect(found?.rule).toBe(
			'layer "src/kernel" may not import layer "src/modules"',
		);
	});

	test('lets a layer import itself', () => {
		expect(run({ [`${kernel}/users/a.ts`]: 'import "../billing/b";' })).toEqual(
			[],
		);
	});

	test('a layer folder that prefixes another is not that layer', () => {
		const check = (files: Record<string, string>) =>
			boundaryViolations(files, registry, {
				roots: [{ dir: '/app/src/modules' }],
				layers: ['/app/src/mod', '/app/src/modules'],
			});
		expect(check({ '/app/src/modules/a.ts': 'import "../mod/b";' })).toEqual(
			[],
		);
		expect(
			check({ '/app/src/mod/a.ts': 'import "../modules/b";' }),
		).toHaveLength(1);
	});

	test('reads a specifier with an extension', () => {
		const found = run({
			[at('sales/a.ts')]:
				'import "../pricing/public.js"; import "../pricing/prices.js";',
		});
		expect(found.map((v) => [v.imported, v.rule])).toEqual([
			['../pricing/prices.js', 'only via public.ts'],
		]);
	});

	test('reports a layer and a module violation of one import', () => {
		const reg = [
			defineModule({ name: 'users' }),
			defineModule({ name: 'pricing' }),
		];
		const found = boundaryViolations(
			{ [`${kernel}/users/a.ts`]: 'import "@/modules/pricing/prices";' },
			reg,
			multi,
		);
		expect(found.map((v) => v.rule)).toEqual([
			'layer "src/kernel" may not import layer "src/modules"',
			'only via public.ts',
		]);
	});

	test('a module of another root needs dependsOn too', () => {
		const [found] = run({ [at('sales/a.ts')]: 'import "../reports/public";' });
		expect(found?.rule).toBe('not in dependsOn');
	});

	test('the single-root form still takes a dependsOn module', () => {
		expect(
			boundaryViolations(
				{ [at('sales/a.ts')]: 'import "../pricing/public"; import "@/x";' },
				registry,
				options,
			),
		).toEqual([]);
	});

	test('a config with glob options throws', async () => {
		await expect(
			assertBoundaries(registry, { roots: [{ dir: 'src' }] }, { surface: 'x' }),
		).rejects.toThrow(/belong to the glob form/);
		await expect(assertBoundaries(registry, { roots: [] })).rejects.toThrow(
			/at least one folder/,
		);
	});

	test('assertBoundaries takes the config object and names the rule', async () => {
		const root = await mkdtemp(join(tmpdir(), 'alxia-modules-'));
		const write = async (path: string, text: string) => {
			await mkdir(join(root, path, '..'), { recursive: true });
			await writeFile(join(root, path), text);
		};
		await write(
			'src/kernel/users/service.ts',
			"import '@/modules/pricing/public';",
		);
		await write('src/modules/pricing/public.ts', 'export const x = 1;');
		await write('src/modules/sales/a.ts', "import '@/modules/pricing/prices';");
		try {
			const run = assertBoundaries(registry, {
				root,
				roots: [
					{ dir: 'src/kernel', surface: 'index' },
					{ dir: 'src/modules', surface: 'public' },
				],
				layers: ['src/kernel', 'src/modules'],
				aliases: { '@/': 'src/' },
			});
			await expect(run).rejects.toThrow(
				/src\/kernel\/users\/service\.ts imports "@\/modules\/pricing\/public": layer "src\/kernel" may not import layer "src\/modules"[\s\S]*src\/modules\/sales\/a\.ts imports "@\/modules\/pricing\/prices": only via public\.ts/,
			);
		} finally {
			await rm(root, { recursive: true });
		}
	});
});
