import { afterEach, describe, expect, test } from 'bun:test';
import { fakeRegistry } from '../test/registry';
import { bumpDependencies, KEPT_EXACT, type Manifest } from './registry';

let stop: (() => void) | undefined;
afterEach(() => stop?.());

describe('bumpDependencies, a pin kept as the template has it', () => {
	test('@softistx/openapi-codegen keeps its exact version while Biome moves to its newest patch', async () => {
		const fake = fakeRegistry({
			'@softistx/openapi-codegen': ['0.13.0', '0.13.1', '0.14.0'],
			'@biomejs/biome': ['2.5.15', '2.5.16', '2.6.0'],
		});
		stop = fake.stop;
		const manifest: Manifest = {
			devDependencies: {
				'@softistx/openapi-codegen': '0.13.0',
				'@biomejs/biome': '2.5.15',
			},
		};
		const bumped = await bumpDependencies(manifest, { url: fake.url });
		expect(manifest.devDependencies).toEqual({
			'@softistx/openapi-codegen': '0.13.0',
			'@biomejs/biome': '2.5.16',
		});
		expect(bumped.moved).toEqual(['@biomejs/biome 2.5.15 -> 2.5.16']);
		expect(KEPT_EXACT.has('@softistx/openapi-codegen')).toBe(true);
	});

	test("the graphql template's GraphQL Code Generator pins stay, whatever the registry has newer", async () => {
		const fake = fakeRegistry({
			'@graphql-codegen/cli': ['7.4.3', '7.4.4'],
			'@graphql-codegen/typescript': ['6.1.0', '6.1.1'],
			'@graphql-codegen/typescript-resolvers': ['6.1.0', '6.1.1'],
			graphql: ['17.0.2', '17.1.0'],
		});
		stop = fake.stop;
		const manifest: Manifest = {
			dependencies: { graphql: '^17.1.0' },
			devDependencies: {
				'@graphql-codegen/cli': '7.4.3',
				'@graphql-codegen/typescript': '6.1.0',
				'@graphql-codegen/typescript-resolvers': '6.1.0',
			},
		};
		await bumpDependencies(manifest, { url: fake.url });
		expect(manifest.devDependencies).toEqual({
			'@graphql-codegen/cli': '7.4.3',
			'@graphql-codegen/typescript': '6.1.0',
			'@graphql-codegen/typescript-resolvers': '6.1.0',
		});
		// graphql itself moves, within what @softistx/alxia-graphql accepts.
		expect(manifest.dependencies?.['graphql']).toBe('^17.1.0');
	});

	test('a failing registry does not name a kept pin', async () => {
		const fake = fakeRegistry(
			{ '@softistx/openapi-codegen': ['0.13.0', '0.13.1'] },
			{ failing: ['@softistx/openapi-codegen'] },
		);
		stop = fake.stop;
		const manifest: Manifest = {
			devDependencies: { '@softistx/openapi-codegen': '0.13.0' },
		};
		const bumped = await bumpDependencies(manifest, { url: fake.url });
		expect(bumped.failed).toEqual([]);
		expect(manifest.devDependencies?.['@softistx/openapi-codegen']).toBe(
			'0.13.0',
		);
	});
});
