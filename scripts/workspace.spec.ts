import { describe, expect, test } from 'bun:test';
import { ROOT } from './artifacts/packages';
import { affected, foldersOf, readNodes, waves } from './workspace';

describe('waves', () => {
	test('a package runs after every sibling it names', () => {
		const order = waves([
			{ name: 'client', dir: '', needs: ['core', 'zod'] },
			{ name: 'core', dir: '', needs: [] },
			{ name: 'docs', dir: '', needs: ['client'] },
		]).map((wave) => wave.map((node) => node.name));
		expect(order).toEqual([['core'], ['client'], ['docs']]);
	});

	test('refuses a cycle', () => {
		expect(() =>
			waves([
				{ name: 'a', dir: '', needs: ['b'] },
				{ name: 'b', dir: '', needs: ['a'] },
			]),
		).toThrow('cycle');
	});
});

describe('foldersOf', () => {
	test('packages by default, the folders named in the order given', () => {
		expect(foldersOf([])).toEqual(['packages']);
		expect(foldersOf(['packages', 'examples'])).toEqual([
			'packages',
			'examples',
		]);
	});

	test('refuses a folder the workspace does not have', () => {
		expect(() => foldersOf(['example'])).toThrow(
			'Unknown folder example: expected packages or examples.',
		);
	});
});

describe('readNodes', () => {
	test('packages holds the packages alone, examples the examples', async () => {
		const packages = await readNodes('packages');
		expect(packages.length).toBeGreaterThan(0);
		for (const node of packages)
			expect(node.name).toStartWith('@softistx/alxia');

		const examples = await readNodes('examples');
		expect(examples.map((node) => node.name)).toContain('react-router-example');
		for (const node of examples) expect(node.dir).toContain('/examples/');
	});

	test('an example needs the packages it uses: they run in the folder before', async () => {
		const [example] = (await readNodes('examples')).filter(
			(node) => node.name === 'react-router-example',
		);
		expect(example?.needs).toContain('@softistx/alxia-react-router');
		// Not in its own folder's names: its first wave, once packages ran.
		expect(waves(example === undefined ? [] : [example])).toHaveLength(1);
	});
});

describe('affected', () => {
	const at = (dir: string) => `${ROOT}/${dir}`;
	const nodes = [
		{ name: '@softistx/alxia', dir: at('packages/core'), needs: [] },
		{
			name: '@softistx/alxia-cors',
			dir: at('packages/cors'),
			needs: ['@softistx/alxia'],
		},
		{
			name: '@softistx/alxia-di',
			dir: at('packages/di'),
			needs: ['@softistx/alxia'],
		},
		{ name: '@softistx/alxia-env', dir: at('packages/env'), needs: [] },
		{ name: 'app', dir: at('examples/app'), needs: ['@softistx/alxia-cors'] },
	];
	const names = (changed: string[]) => [...(affected(nodes, changed) ?? [])];

	test('a package and everything that needs it, transitively', () => {
		expect(names(['packages/core/src/a.ts']).sort()).toEqual([
			'@softistx/alxia',
			'@softistx/alxia-cors',
			'@softistx/alxia-di',
			'app',
		]);
		expect(names(['packages/cors/README.md']).sort()).toEqual([
			'@softistx/alxia-cors',
			'app',
		]);
	});

	test('a leaf runs alone', () => {
		expect(names(['packages/env/src/a.ts'])).toEqual(['@softistx/alxia-env']);
	});

	test('docs, changesets and notes run nothing', () => {
		expect(
			names(['docs/guide.md', '.changeset/x.md', 'AGENTS.md', 'LICENSE']),
		).toEqual([]);
	});

	test('a root file runs everything', () => {
		for (const file of [
			'bun.lock',
			'package.json',
			'tsconfig.base.json',
			'biome.json',
			'build.ts',
			'.github/workflows/ci.yml',
			'scripts/workspace.ts',
		]) {
			expect(affected(nodes, [file])).toBeUndefined();
		}
		expect(affected(nodes, ['packages/env/a.ts', 'bun.lock'])).toBeUndefined();
	});

	test('a path under packages/ that no member owns runs everything', () => {
		expect(affected(nodes, ['packages/gone/a.ts'])).toBeUndefined();
		expect(affected(nodes, ['examples/gone/a.ts'])).toBeUndefined();
	});

	test('a file moved between two packages flags both', () => {
		// `git diff --no-renames` lists the old path and the new one.
		expect(
			names(['packages/env/src/a.ts', 'packages/core/src/a.ts']).sort(),
		).toEqual([
			'@softistx/alxia',
			'@softistx/alxia-cors',
			'@softistx/alxia-di',
			'@softistx/alxia-env',
			'app',
		]);
	});
});
