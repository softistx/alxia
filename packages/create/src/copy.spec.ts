import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ALXIA } from '../test/templates';
import { TEMPLATES as NAMES } from './args';
import { copyTemplate, sourcesOf, TEMPLATES, withName } from './copy';
import { packageName } from './target';

describe('copyTemplate', () => {
	let root: string;
	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), 'alxia-copy-'));
		await Bun.write(
			join(root, 'api', 'package.json'),
			JSON.stringify({
				name: 'stored',
				dependencies: { '@softistx/alxia': 'workspace:^', zod: '^4.2.0' },
				devDependencies: {
					'@softistx/alxia-react-router': 'workspace:^',
					typescript: '^6.0.3',
				},
			}),
		);
		for (const file of ['gitignore', '_bunfig.toml', 'src/app.ts', '.DS_Store'])
			await Bun.write(join(root, 'api', file), file);
		await Bun.write(join(root, 'api', 'src', '.DS_Store'), '');
	});
	afterAll(() => rm(root, { recursive: true, force: true }));

	test("names the manifest and gives alxia's packages their ranges, in both dependency fields", async () => {
		const { manifest } = await copyTemplate('api', 'mine', ALXIA, root);
		expect(manifest).toEqual({
			name: 'mine',
			dependencies: { '@softistx/alxia': '^0.3.0', zod: '^4.2.0' },
			devDependencies: {
				'@softistx/alxia-react-router': '^0.2.0',
				typescript: '^6.0.3',
			},
		});
	});

	test('leaves out a dependency field the template has none of', async () => {
		await Bun.write(
			join(root, 'react-router', 'package.json'),
			JSON.stringify({ dependencies: { '@softistx/alxia': 'workspace:^' } }),
		);
		const { manifest } = await copyTemplate(
			'react-router',
			'mine',
			ALXIA,
			root,
		);
		expect(manifest).toEqual({
			name: 'mine',
			dependencies: { '@softistx/alxia': '^0.3.0' },
		});
	});

	test('refuses an @softistx/alxia* package at workspace: it has no version for', async () => {
		await Bun.write(
			join(root, 'react-router', 'package.json'),
			JSON.stringify({
				dependencies: { '@softistx/alxia-zod': 'workspace:^' },
			}),
		);
		await expect(
			copyTemplate('react-router', 'mine', ALXIA, root),
		).rejects.toThrow(
			'the react-router template names @softistx/alxia-zod at workspace:, which this @softistx/alxia-create has no version for',
		);
	});

	test('renames gitignore and _bunfig.toml, and leaves .DS_Store and package.json out', async () => {
		const { files } = await copyTemplate('api', 'mine', ALXIA, root);
		expect(Object.keys(files).sort()).toEqual([
			'.gitignore',
			'bunfig.toml',
			'src/app.ts',
		]);
		expect(await files['.gitignore']?.text()).toBe('gitignore');
		expect(await files['bunfig.toml']?.text()).toBe('_bunfig.toml');
	});
});

describe('copyTemplate with layers', () => {
	let root: string;
	const put = (path: string, content: string) =>
		Bun.write(join(root, path), content);
	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), 'alxia-layers-'));
		await put(
			'base/package.json',
			JSON.stringify({ name: 'stored', dependencies: { zod: '^4.2.0' } }),
		);
		await put('base/src/a.ts', 'base a stored');
		await put('base/src/b.ts', 'base b');
		await put(
			'base/apps/api/package.json',
			JSON.stringify({
				name: 'stored-api',
				dependencies: { '@softistx/alxia': 'workspace:^' },
			}),
		);
		await put('layer/src/a.ts', 'layer a');
		await put('layer/overrides.json', JSON.stringify(['src/a.ts']));
		await put('layer/src/c.ts', 'layer c');
		await put('clash/src/b.ts', 'clash b');
		await put('base/gitignore', 'base ignore');
		await put('ren/gitignore', 'ren ignore');
		await put('ren/overrides.json', JSON.stringify(['gitignore']));
		await put('bad/overrides.json', JSON.stringify({ src: 1 }));
		await put('stale/overrides.json', JSON.stringify(['src/none.ts']));
		await put('badrm/removes.json', JSON.stringify({ src: 1 }));
		await put('stalerm/removes.json', JSON.stringify(['src/none.ts']));
	});
	afterAll(() => rm(root, { recursive: true, force: true }));

	test('lays the sources down in order; a declared override replaces, overrides.json is not copied', async () => {
		const { files, manifest } = await copyTemplate('api', 'mine', ALXIA, root, [
			'base',
			'layer',
		]);
		expect(Object.keys(files).sort()).toEqual([
			'.gitignore',
			'src/a.ts',
			'src/b.ts',
			'src/c.ts',
		]);
		expect(await files['src/a.ts']?.text()).toBe('layer a');
		expect(manifest['name']).toBe('mine');
	});

	test('resolves the versions of every manifest, nested ones apart', async () => {
		const { packages, files } = await copyTemplate('api', 'mine', ALXIA, root, [
			'base',
		]);
		expect(files['apps/api/package.json']).toBeUndefined();
		expect(packages).toEqual({
			'apps/api/package.json': {
				name: 'stored-api',
				dependencies: { '@softistx/alxia': ALXIA['@softistx/alxia'] },
			},
		});
	});

	test('an override names a renamed file by its stored name', async () => {
		const { files } = await copyTemplate('api', 'mine', ALXIA, root, [
			'base',
			'ren',
		]);
		expect(await files['.gitignore']?.text()).toBe('ren ignore');
	});

	test('refuses an overrides.json that is not an array of strings', async () => {
		await expect(
			copyTemplate('api', 'mine', ALXIA, root, ['base', 'bad']),
		).rejects.toThrow('bad/overrides.json must be a JSON array of paths');
	});

	test('refuses a removes.json that is not an array of strings', async () => {
		await expect(
			copyTemplate('api', 'mine', ALXIA, root, ['base', 'badrm']),
		).rejects.toThrow('badrm/removes.json must be a JSON array of paths');
	});

	test('refuses a removal of a file no earlier source stores, naming the source', async () => {
		await expect(
			copyTemplate('api', 'mine', ALXIA, root, ['base', 'stalerm']),
		).rejects.toThrow(
			'stalerm removes src/none.ts, which no earlier source stores',
		);
	});

	test('refuses an undeclared collision, and an override of a file nothing stores', async () => {
		await expect(
			copyTemplate('api', 'mine', ALXIA, root, ['base', 'clash']),
		).rejects.toThrow(
			'clash stores src/b.ts, which an earlier source already stores: declare it in clash/overrides.json',
		);
		await expect(
			copyTemplate('api', 'mine', ALXIA, root, ['base', 'stale']),
		).rejects.toThrow('overrides src/none.ts, which no earlier source stores');
	});
});

describe('the product template', () => {
	test.each(['single', 'multi'] as const)(
		'gets a bunfig.toml at its root that runs the scripts on Bun (%s)',
		async (tenancy) => {
			const { files } = await copyTemplate(
				'product',
				'my-product',
				ALXIA,
				TEMPLATES,
				undefined,
				'clavix',
				tenancy,
			);
			expect(await files['bunfig.toml']?.text()).toContain('bun = true');
		},
	);
});

describe('sourcesOf and package.merge.json', () => {
	test('the Clavix auth adds the shared layer, then the template\u2019s own wiring', () => {
		expect(sourcesOf('graphql')).toEqual(['graphql']);
		expect(sourcesOf('graphql', 'clavix')).toEqual([
			'graphql',
			'layers/clavix-api',
			'graphql-clavix',
		]);
		expect(sourcesOf('react-router', 'clavix')).toEqual([
			'react-router',
			'layers/clavix-bff',
			'react-router-clavix',
		]);
	});

	test('the multi tenancy adds the organisation layers last, for the product only', () => {
		const single = sourcesOf('product');
		expect(sourcesOf('product', 'none', 'single')).toEqual(single);
		expect(sourcesOf('product', 'none', 'multi')).toEqual([
			...single,
			'layers/product-api-multi:apps/api',
			'layers/product-ui-multi:apps/ui',
			'layers/product-multi',
		]);
		expect(sourcesOf('graphql', 'none', 'multi')).toEqual(['graphql']);
	});

	test('a package.merge.json adds to the manifest, keys sorted, and is not copied', async () => {
		const root = await mkdtemp(join(tmpdir(), 'alxia-merge-'));
		try {
			await Bun.write(
				join(root, 'base/package.json'),
				JSON.stringify({ name: 'x', dependencies: { zod: '^4.2.0' } }),
			);
			await Bun.write(
				join(root, 'layer/package.merge.json'),
				JSON.stringify({ dependencies: { jose: '^6.2.0' } }),
			);
			const { files, manifest } = await copyTemplate(
				'api',
				'mine',
				ALXIA,
				root,
				['base', 'layer'],
			);
			expect(Object.keys(manifest.dependencies ?? {})).toEqual(['jose', 'zod']);
			expect(Object.keys(files)).not.toContain('package.merge.json');
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});

describe('withName', () => {
	test('replaces the placeholder as a whole word only', async () => {
		const file = new Blob([
			'docker build -t my-app .\nmy-app-old, my-apps, the-my-app, `my-app`\n',
		]);
		expect(await (await withName(file, 'my-app', 'web')).text()).toBe(
			'docker build -t web .\nmy-app-old, my-apps, the-my-app, `web`\n',
		);
	});

	test('gives back a file that names none, or is not text, as it is', async () => {
		const text = new Blob(['nothing here\n']);
		expect(await withName(text, 'my-app', 'web')).toBe(text);
		const icon = new Blob([new Uint8Array([0, 0, 1, 0, 0xff, 0xfe, 0x6d])]);
		expect(await withName(icon, 'my-app', 'web')).toBe(icon);
	});
});

describe('a project named "Mon Super Projet"', () => {
	for (const name of NAMES) {
		test(`${name}: no file names the template's own name, and its README's docker commands name the project`, async () => {
			const project = packageName('Mon Super Projet');
			expect(project).toBe('mon-super-projet');
			const { manifest, files } = await copyTemplate(name, project, ALXIA);
			expect(manifest['name']).toBe(project);
			const stored = await Bun.file(
				join(TEMPLATES, name, 'package.json'),
			).json();
			const own = new RegExp(`(?<![\\w-])${stored.name}(?![\\w-])`);
			const naming: string[] = [];
			for (const [path, file] of Object.entries(files)) {
				if (own.test(await file.text())) naming.push(path);
			}
			expect(naming).toEqual([]);
			const docker = ((await files['README.md']?.text()) ?? '')
				.split('\n')
				.filter((line) => /^docker (build|run) /.test(line));
			// The product builds one image per target (`name:api`, `name:ui`).
			expect(docker.length).toBe(name === 'product' ? 2 : 3);
			for (const line of docker)
				expect(line).toMatch(/ mon-super-projet(:\w+)?( |$)/);
		});
	}
});
