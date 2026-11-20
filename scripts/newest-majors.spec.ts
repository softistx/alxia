import { describe, expect, test } from 'bun:test';
import { followLatest, majorOf, rewrite, widenedPeers } from './newest-majors';
import type { Manifest } from './newest-peers';

test('the major of a version or a range', () => {
	expect(majorOf('7.0.2')).toBe(7);
	expect(majorOf('~6.0.3')).toBe(6);
	expect(majorOf('^17.0.0')).toBe(17);
	expect(majorOf('next')).toBeNaN();
});

const root: Manifest = {
	devDependencies: { typescript: '~6.0.3' },
	overrides: { typescript: '~6.0.3' },
};
const graphql: Manifest = {
	name: '@softistx/alxia-graphql',
	peerDependencies: {
		graphql: '^16.11.0 || ^17.0.0',
		'@softistx/graxia': '^0.7.0',
		typescript: '^6.0.3 || ^7.0.0',
	},
	devDependencies: { graphql: '^16.11.0', '@softistx/graxia': '^0.7.0' },
};
const latest = new Map([
	['typescript', '7.0.2'],
	['graphql', '17.0.2'],
]);

test('the widened peers, by the newest major a range names', () => {
	expect(widenedPeers(new Map([['g', graphql]]))).toEqual(
		new Map([
			['graphql', { major: 17, by: ['@softistx/alxia-graphql'] }],
			['typescript', { major: 7, by: ['@softistx/alxia-graphql'] }],
		]),
	);
});

describe('rewrite', () => {
	test('npm’s latest behind each manifest’s own operator', () => {
		const result = rewrite(root, new Map([['g', graphql]]), latest);
		expect(result.root.devDependencies).toEqual({ typescript: '~7.0.2' });
		expect(result.root.overrides).toEqual({ typescript: '~7.0.2' });
		expect(result.packages.get('g')?.devDependencies).toEqual({
			graphql: '^17.0.2',
			'@softistx/graxia': '^0.7.0',
		});
		expect(result.warnings).toEqual([]);
		expect(graphql.devDependencies?.graphql).toBe('^16.11.0');
	});

	test("the versions an example's own copies follow are npm's latest of each widened peer", () => {
		const result = rewrite(root, new Map([['g', graphql]]), latest);
		expect(Object.fromEntries(result.versions)).toEqual({
			graphql: '17.0.2',
			typescript: '7.0.2',
		});
	});

	test('a major no range accepts yet is pinned, and said', () => {
		const result = rewrite(
			root,
			new Map([['g', graphql]]),
			new Map([...latest, ['typescript', '8.0.0']]),
		);
		expect(result.root.devDependencies).toEqual({ typescript: '~8.0.0' });
		expect(result.warnings).toEqual([
			'typescript 8.0.0 is newer than any peer range accepts (^7): it builds and typechecks here; widen the ranges, and Newest peers then runs the specs on it.',
		]);
	});

	test('a new 0.x minor no range accepts is pinned, and said', () => {
		const redis: Manifest = {
			name: '@softistx/alxia-redis',
			peerDependencies: { '@nxgt/redis': '^0.7.0 || ^0.8.0 || ^0.9.0' },
			devDependencies: { '@nxgt/redis': '^0.9.2' },
		};
		const result = rewrite(
			root,
			new Map([['r', redis]]),
			new Map([['@nxgt/redis', '0.10.0']]),
		);
		expect(result.packages.get('r')?.devDependencies?.['@nxgt/redis']).toBe(
			'^0.10.0',
		);
		expect(result.warnings).toEqual([
			'@nxgt/redis 0.10.0 is newer than any peer range accepts (^0.7.0 || ^0.8.0 || ^0.9.0): it builds and typechecks here; widen the ranges, and Newest peers then runs the specs on it.',
		]);
	});

	test('a 0.x latest below every range is said to be below, not newer', () => {
		const redis: Manifest = {
			name: '@softistx/alxia-redis',
			peerDependencies: { '@nxgt/redis': '^0.7.0 || ^0.8.0 || ^0.9.0' },
			devDependencies: { '@nxgt/redis': '^0.9.2' },
		};
		const result = rewrite(
			root,
			new Map([['r', redis]]),
			new Map([['@nxgt/redis', '0.6.4']]),
		);
		expect(result.warnings).toEqual([
			"@nxgt/redis 0.6.4 is below every peer range (^0.7.0 || ^0.8.0 || ^0.9.0): this job tests it, the ranges name nothing older; check whether npm's latest was rolled back.",
		]);
	});

	test('a 0.x latest between two ranges is said to fall between them', () => {
		const redis: Manifest = {
			name: '@softistx/alxia-redis',
			peerDependencies: { '@nxgt/redis': '^0.7.0 || ^0.9.0' },
			devDependencies: { '@nxgt/redis': '^0.9.2' },
		};
		const result = rewrite(
			root,
			new Map([['r', redis]]),
			new Map([['@nxgt/redis', '0.8.1']]),
		);
		expect(result.warnings).toEqual([
			"@nxgt/redis 0.8.1 falls between the peer ranges (^0.7.0 || ^0.9.0): this job tests it; add its minor to the ranges, or check why npm's latest skipped back.",
		]);
	});

	test('a 0.x latest a range accepts is pinned, and says nothing', () => {
		const redis = {
			name: '@softistx/alxia-redis',
			peerDependencies: { '@nxgt/redis': '^0.7.0 || ^0.8.0 || ^0.9.0' },
			devDependencies: { '@nxgt/redis': '^0.9.2' },
		};
		const result = rewrite(
			root,
			new Map([['r', redis]]),
			new Map([['@nxgt/redis', '0.9.5']]),
		);
		expect(result.packages.get('r')?.devDependencies?.['@nxgt/redis']).toBe(
			'^0.9.5',
		);
		expect(result.warnings).toEqual([]);
	});

	test('a latest below the newest accepted major is pinned, and said', () => {
		const result = rewrite(
			root,
			new Map([['g', graphql]]),
			new Map([...latest, ['graphql', '16.14.2']]),
		);
		expect(result.packages.get('g')?.devDependencies?.graphql).toBe('^16.14.2');
		expect(result.warnings).toEqual([
			"npm's latest graphql is 16.14.2, below the newest major a range accepts (^17): this job tests 16, Newest peers tests 17.",
		]);
	});

	test('a range with no operator stays exact; a root with no overrides keeps none', () => {
		const result = rewrite(
			{ devDependencies: { typescript: '6.0.3' } },
			new Map([['g', graphql]]),
			latest,
		);
		expect(result.root.devDependencies).toEqual({ typescript: '7.0.2' });
		expect(result.root.overrides).toBeUndefined();
	});

	test('a last alternative with no major fails', () => {
		const tagged: Manifest = {
			name: '@softistx/alxia-t',
			peerDependencies: { typescript: '^6.0.3 || next' },
		};
		expect(() => rewrite(root, new Map([['t', tagged]]), latest)).toThrow(
			'names no major',
		);
	});

	test('a package widening a peer only another package installs fails', () => {
		const other: Manifest = {
			name: '@softistx/alxia-o',
			peerDependencies: { graphql: '^16.11.0 || ^17.0.0' },
		};
		expect(() =>
			rewrite(
				root,
				new Map([
					['g', graphql],
					['o', other],
				]),
				latest,
			),
		).toThrow("add it to @softistx/alxia-o's devDependencies");
	});

	test('a widened peer nobody installs fails, rather than pass untested', () => {
		const lonely: Manifest = {
			name: '@softistx/alxia-x',
			peerDependencies: { zod: '^4.0.0 || ^5.0.0' },
		};
		expect(() =>
			rewrite(root, new Map([['x', lonely]]), new Map([['zod', '5.0.0']])),
		).toThrow('neither it nor the root installs zod');
	});

	test('a peer npm gave no version of fails', () => {
		expect(() =>
			rewrite(
				root,
				new Map([['g', graphql]]),
				new Map([['graphql', '17.0.2']]),
			),
		).toThrow('npm gave no latest version of typescript');
	});

	test('nothing with alternatives: nothing to test', () => {
		const single: Manifest = {
			name: '@softistx/alxia-z',
			peerDependencies: { zod: '^4.6.5' },
		};
		expect(() => rewrite(root, new Map([['z', single]]), latest)).toThrow(
			'nothing newer to test',
		);
	});
});

test("followLatest gives an example's range npm's latest behind its own operator", () => {
	const follow = followLatest(
		new Map([
			['vite', '8.1.0'],
			['typescript', '7.0.2'],
		]),
	);
	expect(follow('vite', '^8.0.3')).toBe('^8.1.0');
	expect(follow('typescript', '~6.0.3')).toBe('~7.0.2');
	expect(follow('react', '^19.2.8')).toBeUndefined();
});
