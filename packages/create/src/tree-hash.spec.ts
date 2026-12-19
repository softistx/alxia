import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ALXIA } from '../test/templates';
import { TEMPLATES } from './args';
import type { Io } from './io';
import { write } from './write';

/**
 * The SHA-256 of each template's written project, taken before templates were
 * composed from layers: every path and every byte, in path order. A change to
 * a template's own files changes its hash on purpose and is updated with it
 * (`bun test src/tree-hash.spec.ts` prints the new one); a change to the
 * copy code alone must leave all four as they are.
 */
const BASELINE: Record<string, string> = {
	minimal: '7e73e8ce565fde6d06d5d23e18171511cabf7eb0de5ff0e5f2cb4ae79317c818',
	api: 'edc065543512467cc9b6398c1e5920c931eb65245ed02c1f1207506b18206861',
	graphql: '8747f1da5010b53688a1ee0dfff9e5d16bbfce345aa58c81af8e944748a37af1',
	'react-router':
		'066c781a2848340dadd877f79d09cd069bd7f3b7cf2dfd59dea75d2da6454c6d',
};

/** An io whose registry answers nothing: every version stays as the template ships it. */
const io: Io = {
	out: () => {},
	err: () => {},
	ask: () => undefined,
	run: async () => 0,
	env: {},
	fetch: async () => new Response('not found', { status: 404 }),
};

async function hashTree(dir: string): Promise<string> {
	const hasher = new Bun.CryptoHasher('sha256');
	const paths = await Array.fromAsync(
		new Bun.Glob('**').scan({ cwd: dir, dot: true }),
	);
	for (const path of paths.sort()) {
		hasher.update(`${path}\0`);
		hasher.update(await Bun.file(join(dir, path)).bytes());
		hasher.update('\0');
	}
	return hasher.digest('hex');
}

describe('the written projects', () => {
	const roots: string[] = [];
	afterAll(async () => {
		for (const dir of roots) await rm(dir, { recursive: true, force: true });
	});
	for (const template of TEMPLATES.filter((name) => name !== 'product')) {
		test(`${template}: byte-identical to the project written before layers`, async () => {
			const root = await mkdtemp(join(tmpdir(), 'alxia-tree-'));
			roots.push(root);
			const target = join(root, 'my-project');
			await write(target, template, ALXIA, io);
			const hash = await hashTree(target);
			if (BASELINE[template] !== hash) console.log(template, hash);
			expect(hash).toBe(BASELINE[template] as string);
		});
	}
});

describe('a manifest below the root', () => {
	test('has its versions moved to the registry too', async () => {
		const root = await mkdtemp(join(tmpdir(), 'alxia-nested-'));
		try {
			await Bun.write(
				join(root, 'api', 'package.json'),
				JSON.stringify({ name: 'x', dependencies: { zod: '^4.2.0' } }),
			);
			await Bun.write(
				join(root, 'api', 'apps', 'web', 'package.json'),
				JSON.stringify({ name: 'x-web', dependencies: { zod: '^4.2.0' } }),
			);
			const answering: Io = {
				...io,
				fetch: async () =>
					Response.json({
						'dist-tags': { latest: '4.6.5' },
						versions: { '4.2.0': {}, '4.6.5': {} },
					}),
			};
			await write(join(root, 'out'), 'api', ALXIA, answering, root);
			for (const file of ['package.json', 'apps/web/package.json']) {
				const m = await Bun.file(join(root, 'out', file)).json();
				expect(m.dependencies.zod).toBe('^4.6.5');
			}
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});
