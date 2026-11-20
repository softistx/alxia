import { describe, expect, test } from 'bun:test';
import { readPackages, subpathsOf } from './packages';

describe('subpathsOf', () => {
	test('names every exported subpath, and not package.json', () => {
		expect(
			subpathsOf('@softistx/alxia', {
				'.': {},
				'./integration': {},
				'./package.json': './package.json',
			}),
		).toEqual(['@softistx/alxia', '@softistx/alxia/integration']);
	});
});

describe('readPackages', () => {
	test('verify:artifacts packs packages/* alone, never an example', async () => {
		const pkgs = await readPackages();
		expect(pkgs.length).toBeGreaterThan(0);
		for (const pkg of pkgs) {
			expect(pkg.name).toStartWith('@softistx/alxia');
			expect(pkg.dir).toContain('/packages/');
		}
	});
});
