import { describe, expect, test } from 'bun:test';
import {
	accessProblems,
	manifestShapeProblems,
	workspaceProblems,
} from './manifest';

describe('manifestShapeProblems', () => {
	const httpyz = { name: '@softistx/alxia', version: '0.4.0' };
	const binding = (peerDependencies: Record<string, string>) => ({
		name: '@softistx/alxia-jwt',
		version: '0.3.0',
		peerDependencies,
	});

	test('accepts a caret range on a sibling that includes it', () => {
		expect(
			manifestShapeProblems([httpyz, binding({ '@softistx/alxia': '^0.4.0' })]),
		).toEqual([]);
	});

	test('refuses an exact pin on a sibling: two copies, two ValidationError classes', () => {
		expect(
			manifestShapeProblems([httpyz, binding({ '@softistx/alxia': '0.4.0' })]),
		).toEqual([expect.stringContaining('pins a sibling exactly')]);
	});

	test('refuses a sibling range that excludes the sibling published beside it', () => {
		expect(
			manifestShapeProblems([httpyz, binding({ '@softistx/alxia': '^0.3.0' })]),
		).toEqual([
			expect.stringContaining(
				'excludes @softistx/alxia@0.4.0, which is being published beside it',
			),
		]);
	});

	test('refuses a package that lists itself', () => {
		expect(
			manifestShapeProblems([
				{ ...httpyz, peerDependencies: { '@softistx/alxia': '.' } },
			]),
		).toEqual([expect.stringContaining('lists itself')]);
	});

	test('refuses link: and file: where a consumer installs, and not in devDependencies', () => {
		expect(
			manifestShapeProblems([
				{
					name: '@softistx/alxia',
					peerDependencies: { a: 'link:../a' },
					optionalDependencies: { b: 'file:../b' },
					devDependencies: { c: 'link:../c' },
				},
			]),
		).toEqual([
			'@softistx/alxia: peerDependencies.a = link:../a',
			'@softistx/alxia: optionalDependencies.b = file:../b',
		]);
	});

	test('refuses any dependency: alxia packages have peers only', () => {
		expect(
			manifestShapeProblems([
				{
					name: '@softistx/alxia',
					version: '1.0.0',
					dependencies: { zod: '^4.0.0' },
				},
			]),
		).toEqual([
			'@softistx/alxia: declares dependencies (zod); every alxia package has none — what it needs at runtime is a peer, chosen and installed by the app',
		]);
	});
});

describe('accessProblems', () => {
	test('accepts a scoped package published as restricted', () => {
		expect(
			accessProblems({
				name: '@softistx/alxia',
				publishConfig: { access: 'restricted' },
			}),
		).toEqual([]);
	});

	test('refuses a scoped package with no publishConfig', () => {
		expect(accessProblems({ name: '@softistx/alxia' })).toEqual([
			'@softistx/alxia: publishConfig.access is not "restricted"; the org is on npm Teams and publishes its packages as restricted',
		]);
	});
});

describe('workspaceProblems', () => {
	test('accepts a packed manifest whose ranges are versions', () => {
		expect(
			workspaceProblems({
				name: '@softistx/alxia-create',
				devDependencies: { '@softistx/alxia': '^0.3.0' },
			}),
		).toEqual([]);
	});

	test('refuses a workspace: range the pack left, devDependencies included', () => {
		expect(
			workspaceProblems({
				name: '@softistx/alxia-create',
				devDependencies: { '@softistx/alxia': 'workspace:^' },
			}),
		).toEqual([
			'@softistx/alxia-create: devDependencies.@softistx/alxia = workspace:^ in the packed manifest; bun pm pack should have written the version',
		]);
	});
});
