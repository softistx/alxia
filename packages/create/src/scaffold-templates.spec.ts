import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { ALXIA, type FakeOptions, fake, json, useProject } from '../test/main';
import { main } from './main';

const project = useProject();
/** A fake terminal asking this test's registry. */
const ask = (options: FakeOptions = {}) => fake(project.registry.url, options);

describe('create-alxia: the minimal and graphql projects written', () => {
	test('minimal: one alxia dependency, the newest tooling, bun dev as the next step', async () => {
		const { io, out } = ask();
		expect(
			await main(
				['hello', '--template', 'minimal', '--no-install'],
				project.root,
				io,
			),
		).toBe(0);
		const manifest = await json(join(project.root, 'hello', 'package.json'));
		expect(manifest.name).toBe('hello');
		expect(manifest.dependencies).toEqual({
			'@softistx/alxia': ALXIA['@softistx/alxia'],
		});
		expect(manifest.devDependencies.typescript).toBe('^7.0.2');
		expect(manifest.devDependencies['@biomejs/biome']).toBe('2.5.16');
		expect(
			await Bun.file(join(project.root, 'hello', 'src/index.ts')).text(),
		).toContain('alxia().get("/"');
		expect(out.at(-1)).toContain('holds the minimal template');
	});

	test('graphql: alxia at its versions, graxia and graphql at the newest they accept, the generator kept', async () => {
		const { io } = ask();
		expect(
			await main(
				['gql', '--template', 'graphql', '--no-install'],
				project.root,
				io,
			),
		).toBe(0);
		const dir = join(project.root, 'gql');
		const manifest = await json(join(dir, 'package.json'));
		expect(manifest.dependencies).toEqual({
			'@softistx/alxia': ALXIA['@softistx/alxia'],
			'@softistx/alxia-env': ALXIA['@softistx/alxia-env'],
			'@softistx/alxia-graphql': ALXIA['@softistx/alxia-graphql'],
			'@softistx/graxia': '^0.18.0',
			'@softistx/graxia-graphiql': '^0.4.1',
			dataloader: '^2.2.3',
			graphql: '^17.1.0',
			zod: '^4.6.5',
		});
		// Committed output, so the generator stays as the template ships it.
		expect(manifest.devDependencies['@graphql-codegen/cli']).toBe('7.4.3');
		expect(manifest.scripts.generate).toBe(
			'graphql-codegen --config codegen.ts',
		);
		for (const file of [
			'schema.graphql',
			'codegen.ts',
			'src/generated/resolvers.ts',
			'biome.json',
			'.gitignore',
		]) {
			expect(await Bun.file(join(dir, file)).exists()).toBe(true);
		}
		expect(await Bun.file(join(dir, '_biome.json')).exists()).toBe(false);
	});

	test('with no template given, minimal is the one asked first', async () => {
		const { io, err } = ask({ answers: ['here', 'minimal'] });
		expect(await main(['--no-install'], project.root, io)).toBe(0);
		expect(err).toEqual([]);
		expect(
			await Bun.file(join(project.root, 'here/src/index.ts')).exists(),
		).toBe(true);
	});

	test('product: two apps in one repository, named for the project, with sibling workspaces kept', async () => {
		const { io, out } = ask();
		expect(
			await main(
				['shop', '--template', 'product', '--no-install'],
				project.root,
				io,
			),
		).toBe(0);
		const dir = join(project.root, 'shop');
		const root = await json(join(dir, 'package.json'));
		expect(root.name).toBe('shop');
		expect(root.workspaces).toEqual(['apps/*', 'packages/*']);
		const api = await json(join(dir, 'apps/api/package.json'));
		const ui = await json(join(dir, 'apps/ui/package.json'));
		expect(api.name).toBe('@shop/api');
		expect(ui.name).toBe('@shop/ui');
		expect(JSON.stringify([root, api, ui])).not.toContain('workspace:^"');
		for (const file of [
			'Dockerfile',
			'compose.yaml',
			'.gitignore',
			'biome.json',
			'apps/api/src/auth/mock.ts',
			'apps/ui/schema.graphql',
			'apps/ui/app/generated/gql.ts',
			'apps/ui/app/graphql.server.ts',
		]) {
			expect(await Bun.file(join(dir, file)).exists()).toBe(true);
		}
		// The base's own Dockerfile and README are the root's now.
		expect(await Bun.file(join(dir, 'apps/ui/Dockerfile')).exists()).toBe(
			false,
		);
		expect(await Bun.file(join(dir, 'apps/api/Dockerfile')).exists()).toBe(
			false,
		);
		expect(out.at(-1)).toContain('holds the product template');
	});

	test('product: --tenancy multi and --auth are refused, --tenancy is for product only', async () => {
		for (const [args, text] of [
			[['--template', 'product', '--tenancy', 'multi'], 'not available yet'],
			[['--template', 'product', '--auth', 'clavix'], 'Clavix is built in'],
			[
				['--template', 'minimal', '--tenancy', 'single'],
				'product template only',
			],
		] as const) {
			const { io, err } = ask();
			expect(await main(['x', ...args, '--no-install'], project.root, io)).toBe(
				1,
			);
			expect(err[0]).toContain(text);
		}
	});
});
