import { describe, expect, test } from 'bun:test';
import { read, report, type Tracked, tracked } from './check-nxgt-versions';
import { lock, manifests } from './test/check-nxgt-versions-helpers';

describe('tracked', () => {
	test('lists the external @nxgt/* and @softistx/* devDependencies, with who names them, their peer ranges and what is locked', () => {
		expect(tracked(manifests, lock)).toEqual([
			{
				name: '@nxgt/i18n',
				dirs: ['packages/i18n'],
				peers: ['^2.0.0'],
				locked: ['2.0.0'],
			},
			{
				name: '@nxgt/redis',
				dirs: ['packages/core', 'packages/redis'],
				peers: ['^0.3.1'],
				locked: ['0.3.1'],
			},
		]);
	});

	test('tracks an external @softistx/* devDependency, a legacy @nxgt/* one, and skips an in-repo @softistx/alxia-* sibling whatever its spec', () => {
		const fixtures = new Map([
			[
				'packages/create',
				{
					name: '@softistx/alxia-create',
					devDependencies: {
						'@softistx/openapi-codegen': '0.13.0',
						'@softistx/alxia-redis': '^1.0.0',
						'@nxgt/httpyz': '^1.0.0',
					},
				},
			],
			['packages/redis', { name: '@softistx/alxia-redis' }],
		]);
		const found = tracked(fixtures, {
			'@softistx/openapi-codegen': ['@softistx/openapi-codegen@0.13.0'],
			'@nxgt/httpyz': ['@nxgt/httpyz@1.0.0'],
		});
		expect(found.map(({ name }) => name)).toEqual([
			'@nxgt/httpyz',
			'@softistx/openapi-codegen',
		]);
		expect(found[1]?.locked).toEqual(['0.13.0']);
	});

	test('skips a workspace: devDependency and anything outside @nxgt/ and @softistx/', () => {
		const names = tracked(manifests, lock).map((one) => one.name);
		expect(names).not.toContain('@nxgt/local');
		expect(names).not.toContain('@softistx/alxia');
		expect(names).not.toContain('@softistx/alxia-redis');
		expect(names).not.toContain('zod');
	});

	test('holds every version the lock resolves, oldest first, and no other kind of source', () => {
		const [i18n] = tracked(manifests, {
			'@nxgt/i18n': ['@nxgt/i18n@2.0.0'],
			'@softistx/alxia-i18n/@nxgt/i18n': ['@nxgt/i18n@1.10.0'],
			'@softistx/alxia-x/@nxgt/i18n': ['@nxgt/i18n@github:softistx/nxgt-core'],
		});
		expect(i18n?.locked).toEqual(['1.10.0', '2.0.0']);
	});

	test('reads an empty lock as nothing locked', () => {
		expect(tracked(manifests, {}).map((one) => one.locked)).toEqual([[], []]);
	});
});

describe('report', () => {
	test('names the package, both versions, where it is declared and its peer range', () => {
		expect(
			report([
				{
					name: '@nxgt/redis',
					dirs: ['packages/redis'],
					peers: ['^0.3.1'],
					locked: '0.3.1',
					latest: '0.4.0',
					admitted: false,
				},
				{
					name: '@nxgt/i18n',
					dirs: ['packages/i18n'],
					peers: ['^2.0.0'],
					locked: null,
					latest: '2.1.0',
					admitted: true,
				},
				{
					name: '@nxgt/x',
					dirs: ['packages/x'],
					peers: [],
					locked: '1.0.0',
					latest: '1.1.0',
					admitted: true,
				},
			]),
		).toEqual([
			'@nxgt/redis: 0.3.1 → 0.4.0 (packages/redis, peer ^0.3.1 must widen)',
			'@nxgt/i18n: not in bun.lock → 2.1.0 (packages/i18n, peer ^2.0.0 admits it)',
			'@nxgt/x: 1.0.0 → 1.1.0 (packages/x)',
		]);
	});
});

describe('read', () => {
	test("reads this repository's adapters and bun.lock, trailing commas included", async () => {
		const { manifests: found, lockPackages } = await read();
		const packages: Tracked[] = tracked(found, lockPackages);
		expect(packages.map(({ name, dirs }) => [name, dirs])).toEqual([
			// The @nxgt/* packages still on npm, then every @softistx/* one from
			// outside this repository (the adapters' wrapped packages, the create
			// package's tools).
			// @softistx/alxia-react-router's @nxgt/graphql-client is a devDependency
			// (its /errors spec checks that the client's ApiError fits ApiErrorLike)
			// and an optional peer (useLiveSubscription takes the client's
			// subscription transport).
			['@nxgt/graphql-client', ['packages/react-router']],
			['@nxgt/httpyz', ['packages/create']],
			['@nxgt/openapi-httpyz', ['packages/create']],
			['@softistx/di', ['packages/di']],
			['@softistx/graxia', ['packages/create', 'packages/graphql']],
			['@softistx/graxia-envelop', ['packages/graphql']],
			['@softistx/graxia-graphiql', ['packages/create', 'packages/graphql']],
			['@softistx/i18n', ['packages/i18n', 'packages/janus']],
			['@softistx/image', ['packages/media']],
			['@softistx/janus', ['packages/janus', 'packages/react-router']],
			['@softistx/mongo', ['packages/events', 'packages/tenancy']],
			['@softistx/openapi-codegen', ['packages/create']],
			['@softistx/redis', ['packages/events', 'packages/redis']],
			['@softistx/s3', ['packages/media']],
			['@softistx/telemetry', ['packages/graphql', 'packages/telemetry']],
		]);
		expect(packages.map(({ name }) => name)).toContain(
			'@softistx/openapi-codegen',
		);
		for (const one of packages) {
			expect(one.locked.length).toBeGreaterThan(0);
			// A tool of the create package or an envelop plugin has no peer range;
			// an adapter's wrapped package has one.
			expect(one.peers.length).toBeLessThanOrEqual(1);
			if (one.dirs.length === 1 && !one.dirs.includes('packages/create')) {
				expect(one.peers.length).toBe(
					one.name === '@softistx/graxia-envelop' ? 0 : 1,
				);
			}
		}
	});

	test('reads packages/* alone: an example is no release to keep current', async () => {
		const { manifests: found } = await read();
		expect(found.size).toBeGreaterThan(0);
		for (const dir of found.keys()) expect(dir).toStartWith('packages/');
	});
});
