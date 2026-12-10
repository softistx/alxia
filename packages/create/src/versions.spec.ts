import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alxiaRanges, PEER_RANGES } from './versions';

const PACKAGES = new URL('../..', import.meta.url).pathname;
const peersOf = async (dir: string): Promise<Record<string, string>> =>
	(await Bun.file(join(PACKAGES, dir, 'package.json')).json()).peerDependencies;
const versionOf = async (dir: string): Promise<string> =>
	(await Bun.file(join(PACKAGES, dir, 'package.json')).json()).version;

describe('PEER_RANGES', () => {
	// Kept twice on purpose: the published @softistx/alxia-create cannot read a
	// sibling's manifest. A widened peer fails here until it is widened there.
	test("is each package's own peer range", async () => {
		const reactRouter = await peersOf('react-router');
		const graphqlPeers = await peersOf('graphql');
		const ranges: Record<string, string> = { ...PEER_RANGES };
		expect(ranges).toEqual({
			typescript: (await peersOf('core'))['typescript'] as string,
			zod: (await peersOf('zod'))['zod'] as string,
			'react-router': reactRouter['react-router'] as string,
			vite: reactRouter['vite'] as string,
			graphql: graphqlPeers['graphql'] as string,
			'@softistx/graxia': graphqlPeers['@softistx/graxia'] as string,
			'@softistx/graxia-graphiql': graphqlPeers[
				'@softistx/graxia-graphiql'
			] as string,
			'@softistx/material': reactRouter['@softistx/material'] as string,
			jose: reactRouter['jose'] as string,
			'@softistx/redis': (await peersOf('redis'))['@softistx/redis'] as string,
		});
		for (const dir of ['react-router', 'zod', 'graphql']) {
			expect((await peersOf(dir))['typescript']).toBe(PEER_RANGES.typescript);
		}
	});
});

describe('alxiaRanges', () => {
	const dirs: string[] = [];
	afterAll(async () => {
		for (const dir of dirs) await rm(dir, { recursive: true, force: true });
	});

	test("in the workspace, workspace:^ reads as ^ and the sibling's version, as bun publish writes it", async () => {
		expect(await alxiaRanges()).toEqual({
			'@softistx/alxia': `^${await versionOf('core')}`,
			'@softistx/alxia-clavix': `^${await versionOf('clavix')}`,
			'@softistx/alxia-env': `^${await versionOf('env')}`,
			'@softistx/alxia-graphql': `^${await versionOf('graphql')}`,
			'@softistx/alxia-openapi': `^${await versionOf('openapi')}`,
			'@softistx/alxia-react-router': `^${await versionOf('react-router')}`,
			'@softistx/alxia-redis': `^${await versionOf('redis')}`,
			'@softistx/alxia-secure-headers': `^${await versionOf('secure-headers')}`,
			'@softistx/alxia-tenancy': `^${await versionOf('tenancy')}`,
		});
	});

	test('published, the ranges its package.json carries', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'alxia-create-versions-'));
		dirs.push(dir);
		const file = join(dir, 'package.json');
		await Bun.write(
			file,
			JSON.stringify({
				devDependencies: {
					'@softistx/alxia': '^0.3.0',
					'@softistx/alxia-clavix': '^0.14.0',
					'@softistx/alxia-env': '^0.1.0',
					'@softistx/alxia-graphql': '^0.2.0',
					'@softistx/alxia-openapi': '^0.4.0',
					'@softistx/alxia-react-router': '^0.2.0',
					'@softistx/alxia-redis': '^0.1.0',
					'@softistx/alxia-secure-headers': '^0.6.0',
					'@softistx/alxia-tenancy': '^0.1.0',
				},
			}),
		);
		expect(await alxiaRanges(new URL(`file://${file}`))).toEqual({
			'@softistx/alxia': '^0.3.0',
			'@softistx/alxia-clavix': '^0.14.0',
			'@softistx/alxia-env': '^0.1.0',
			'@softistx/alxia-graphql': '^0.2.0',
			'@softistx/alxia-openapi': '^0.4.0',
			'@softistx/alxia-react-router': '^0.2.0',
			'@softistx/alxia-redis': '^0.1.0',
			'@softistx/alxia-secure-headers': '^0.6.0',
			'@softistx/alxia-tenancy': '^0.1.0',
		});
	});

	test('refuses a manifest that does not name one of them', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'alxia-create-versions-'));
		dirs.push(dir);
		const file = join(dir, 'package.json');
		await Bun.write(file, JSON.stringify({ devDependencies: {} }));
		await expect(alxiaRanges(new URL(`file://${file}`))).rejects.toThrow(
			'@softistx/alxia-create: its package.json names no @softistx/alxia',
		);
	});
});
