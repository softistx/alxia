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
	minimal: 'f5255809be1d2fec692b9953a887c98e3b0911b14a703a5c9d02cb9b7a3a84e7',
	api: '17b8c58613396ff235ea380a6ef3c9e446347d615308de5dec8db9013112d037',
	graphql: '7c441070cdd312444048af8d9ee9bebee80f31b72b446b4c063fcf55f81675ee',
	'react-router':
		'f63056732f5a8720ffc911e3e421c1956804813c7ac88d48368ffa282b792191',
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
