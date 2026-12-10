import { describe, expect, test } from 'bun:test';
import { $ } from 'bun';
import {
	distAnswers,
	distRefuses,
	expectBiomeClean,
	expectSpecPasses,
	expectTypechecks,
	useFixture,
} from '../../test/project';
import { copyTemplate } from '../copy';
import { alxiaRanges } from '../versions';

const dir = useFixture('graphql', 'clavix');
const CLAVIX = {
	CLAVIX_ISSUER: 'https://acme.clavix.example',
	CLAVIX_AUDIENCE: 'https://api.example.com',
	CLAVIX_API_ORIGIN: 'https://api.example.com',
	CLAVIX_SCOPE: 'notes',
};

const written = async () =>
	copyTemplate(
		'graphql',
		'my-graphql-api',
		await alxiaRanges(),
		undefined,
		undefined,
		'clavix',
	);

describe('the graphql template with --auth clavix', () => {
	test('its manifest adds Clavix, Redis and jose, and keeps the rest of the graphql template', async () => {
		const { manifest } = await written();
		const plain = await copyTemplate(
			'graphql',
			'my-graphql-api',
			await alxiaRanges(),
		);
		expect(manifest['scripts']).toEqual(plain.manifest['scripts'] ?? {});
		expect(Object.keys(manifest.dependencies ?? {})).toEqual(
			[
				...Object.keys(plain.manifest.dependencies ?? {}),
				'@softistx/alxia-clavix',
				'@softistx/alxia-redis',
				'@softistx/redis',
			].sort((a, b) => a.localeCompare(b)),
		);
		expect(manifest.devDependencies?.['jose']).toBe('^6.2.0');
	});

	test('its schema.graphql is the graphql template’s, byte for byte', async () => {
		const { files } = await written();
		const plain = await copyTemplate(
			'graphql',
			'my-graphql-api',
			await alxiaRanges(),
		);
		expect(await files['schema.graphql']?.text()).toBe(
			await plain.files['schema.graphql']?.text(),
		);
		expect(await files['src/generated/resolvers.ts']?.text()).toBe(
			await plain.files['src/generated/resolvers.ts']?.text(),
		);
	});

	test('its .env.example names each variable src/env.ts declares, and the Clavix ones', async () => {
		const { files } = await written();
		const example = (await files['.env.example']?.text()) ?? '';
		const source = (await files['src/env.ts']?.text()) ?? '';
		const read = [...source.matchAll(/^\s+(\w+): z\b/gm)].map(
			([, name]) => name,
		);
		expect(read.sort()).toEqual(['PORT', 'REDIS_URL', 'TRUSTED_PROXIES']);
		for (const name of [
			...read,
			'CLAVIX_ISSUER',
			'CLAVIX_AUDIENCE',
			'CLAVIX_API_ORIGIN',
			'CLAVIX_SCOPE',
			'CLAVIX_MACHINE_CLIENT_ID',
			'CLAVIX_MACHINE_SECRET_FILE',
		])
			expect(example).toMatch(new RegExp(`^(# )?${name}=`, 'm'));
	});

	test('its src/generated/ is what its GraphQL Code Generator writes from schema.graphql', async () => {
		const result = await $`${process.execPath} run generate --check`
			.cwd(dir)
			.nothrow()
			.quiet();
		expect(result.exitCode).toBe(0);
		expect(`${result.stdout}${result.stderr}`).not.toContain('stale files');
	});

	test('bun run build makes a dist/ that answers { __typename } alone, given the CLAVIX_ variables', async () => {
		const status = await distAnswers(
			dir,
			'dist/server.js',
			(base) =>
				fetch(new URL('/graphql', base), {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ query: '{ __typename }' }),
				}),
			CLAVIX,
		);
		expect(status).toBe(200);
	}, 30_000);

	test('without the CLAVIX_ variables the server refuses to start, naming them', async () => {
		const { code, output } = await distRefuses(dir, 'dist/server.js', {});
		expect(code).not.toBe(0);
		expect(output).toContain('CLAVIX_ISSUER');
	}, 30_000);

	test('bun run check:ci passes on the project and its build', () =>
		expectBiomeClean(dir, 'dist/server.js'));

	test(
		"typechecks under this repository's strictest settings",
		() => expectTypechecks(dir),
		30_000,
	);

	// Its own specs: the layer's guard and picture specs, the app's.
	test(
		'its specs pass: accepted, replay refused, wrong scope refused, picture authorised',
		() => expectSpecPasses(dir, 33),
		60_000,
	);
});
