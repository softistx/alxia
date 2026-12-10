import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { ALXIA, type FakeOptions, fake, json, useProject } from '../test/main';
import { main } from './main';

const project = useProject();
/** A fake terminal asking this test's registry. */
const ask = (options: FakeOptions = {}) => fake(project.registry.url, options);

/** The generated files (text only) that still name a placeholder of a base template. */
async function placeholdersIn(dir: string): Promise<string[]> {
	const found: string[] = [];
	for await (const file of new Bun.Glob('**/*').scan({ cwd: dir, dot: true })) {
		const text = await Bun.file(join(dir, file))
			.text()
			.catch(() => '');
		if (/(?<![\w-])(my-graphql-api|my-app)(?![\w-])/.test(text)) {
			found.push(file);
		}
	}
	return found;
}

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
		expect(await placeholdersIn(dir)).toEqual([]);
	});

	test('product --tenancy multi: organisations in the API and the UI, the single skeleton\u2019s home replaced', async () => {
		const { io, err } = ask();
		const code = await main(
			['shop', '--template', 'product', '--tenancy', 'multi', '--no-install'],
			project.root,
			io,
		);
		expect({
			code,
			errors: err.filter((line) => !line.includes('warning')),
		}).toEqual({
			code: 0,
			errors: [],
		});
		const dir = join(project.root, 'shop');
		const has = (file: string) => Bun.file(join(dir, file)).exists();
		for (const file of [
			'apps/api/src/organisations/organisations.ts',
			'apps/api/src/organisations/scoped.ts',
			'apps/ui/app/organisation.server.ts',
			'apps/ui/app/routes/entry.ts',
			'apps/ui/app/routes/organisations.tsx',
			'apps/ui/app/routes/organisation-new.tsx',
			'apps/ui/app/routes/organisation-home.tsx',
			'apps/ui/app/routes/shell.tsx',
			'apps/ui/app/routes/settings.tsx',
		]) {
			expect(await has(file)).toBe(true);
		}
		// The single tenant's home is gone: the entry redirects instead.
		expect(await has('apps/ui/app/routes/home.tsx')).toBe(false);
		const routes = await Bun.file(join(dir, 'apps/ui/app/routes.ts')).text();
		expect(routes).toContain('organisations/:organisationId/home');
		expect(routes).not.toMatch(/"[^"]*:\w*slug/i);
		// The API and the UI hold the one schema.
		expect(await Bun.file(join(dir, 'apps/ui/schema.graphql')).text()).toBe(
			await Bun.file(join(dir, 'apps/api/schema.graphql')).text(),
		);
		const agents = await Bun.file(join(dir, 'AGENTS.md')).text();
		expect(agents).toContain('## Tenancy');
		expect(agents).not.toContain('single tenant');
		expect(await placeholdersIn(dir)).toEqual([]);
	});

	test('product, single (the default, given or not): no organisation anywhere, the same files', async () => {
		const trees: string[][] = [];
		for (const flags of [[], ['--tenancy', 'single']]) {
			const { io } = ask();
			const name = `solo${trees.length}`;
			expect(
				await main(
					[name, '--template', 'product', ...flags, '--no-install'],
					project.root,
					io,
				),
			).toBe(0);
			const dir = join(project.root, name);
			const files = (
				await Array.fromAsync(
					new Bun.Glob('**/*').scan({ cwd: dir, dot: true }),
				)
			).sort();
			expect(files.filter((file) => /organisation/i.test(file))).toEqual([]);
			expect(files).toContain('apps/ui/app/routes/home.tsx');
			expect(await Bun.file(join(dir, 'AGENTS.md')).text()).toContain(
				'single tenant',
			);
			trees.push(files);
		}
		expect(trees[1]).toEqual(trees[0]);
	});

	test('the template prompt asks the tenancy of a product, and only of one', async () => {
		const { io, err } = ask({ answers: ['asked', 'product', 'multi'] });
		expect(await main(['--no-install'], project.root, io)).toBe(0);
		expect(err.filter((line) => !line.includes('warning'))).toEqual([]);
		expect(
			await Bun.file(
				join(project.root, 'asked/apps/ui/app/routes/organisations.tsx'),
			).exists(),
		).toBe(true);
		const refused = ask({ answers: ['bad', 'product', 'several'] });
		expect(await main(['--no-install'], project.root, refused.io)).toBe(1);
		expect(refused.err[0]).toContain('unknown tenancy several');
		const plain = ask({ answers: ['plain', 'minimal'] });
		expect(await main(['--no-install'], project.root, plain.io)).toBe(0);
	});

	test('product: --auth is refused, --tenancy is for product only', async () => {
		for (const [args, text] of [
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
