import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkHelp, flattenRoutes, matchesIgnore } from './index';

const dirs: string[] = [];
afterEach(() => {
	for (const dir of dirs.splice(0))
		rmSync(dir, { recursive: true, force: true });
});

const flow = (routes: string[], capture = 'open') => `---
id: f
title: F
roles: [editor]
routes: [${routes.join(', ')}]
captures:
  - step: 1
    name: ${capture}
    alt: A
---
## One
`;

function app(files: Record<string, string>, captures: string[] = []) {
	const root = mkdtempSync(join(tmpdir(), 'help-check-'));
	dirs.push(root);
	mkdirSync(join(root, 'docs/flows/captures'), { recursive: true });
	for (const [name, text] of Object.entries(files)) {
		writeFileSync(join(root, 'docs/flows', name), text);
	}
	for (const file of captures)
		writeFileSync(join(root, 'docs/flows/captures', file), '');
	return root;
}
const all = (n: string) =>
	['1440', '360'].flatMap((w) =>
		['light', 'dark'].map((t) => `${n}.${w}.${t}.webp`),
	);

const config = [
	{
		file: 'routes/layout.tsx',
		children: [
			{ file: 'routes/home.tsx' },
			{ file: 'routes/posts.tsx', id: 'posts' },
			{ file: 'routes/api.logout.ts' },
		],
	},
];

describe('flattenRoutes', () => {
	test('ids from files, layouts are not screens', () => {
		expect(flattenRoutes(config)).toEqual([
			{ id: 'root', screen: false, ancestors: [] },
			{ id: 'routes/layout', screen: false, ancestors: ['root'] },
			{ id: 'routes/home', screen: true, ancestors: ['root', 'routes/layout'] },
			{ id: 'posts', screen: true, ancestors: ['root', 'routes/layout'] },
			{
				id: 'routes/api.logout',
				screen: true,
				ancestors: ['root', 'routes/layout'],
			},
		]);
		expect(matchesIgnore('routes/api.logout', ['routes/api.*'])).toBe(true);
	});
});

describe('checkHelp', () => {
	test('passes when every screen is covered, captures exist', async () => {
		const root = app(
			{ 'a.en.md': flow(['routes/home', 'posts']) },
			all('open'),
		);
		const result = await checkHelp({ root, config, ignore: ['routes/api.*'] });
		expect(result.problems).toEqual([]);
		expect(result).toMatchObject({ ok: true, flows: 1, screens: 3 });
	});

	test('a cited layout covers the screens under it, as resolveHelp does', async () => {
		const root = app({ 'a.en.md': flow(['routes/layout']) }, all('open'));
		const result = await checkHelp({ root, config, ignore: ['routes/api.*'] });
		expect(result.problems).toEqual([]);
		expect(result.ok).toBe(true);
	});

	test('a cited layout covers only its own subtree', async () => {
		const nested = [
			{ file: 'routes/a.tsx', children: [{ file: 'routes/a.one.tsx' }] },
			{ file: 'routes/b.tsx', children: [{ file: 'routes/b.one.tsx' }] },
		];
		const root = app({ 'a.en.md': flow(['routes/a']) }, all('open'));
		const { problems } = await checkHelp({ root, config: nested });
		expect(problems.map((p) => p.message)).toEqual([
			expect.stringContaining('"routes/b.one"'),
		]);
	});

	test('fails on an uncovered screen, an unknown route and a missing capture', async () => {
		const root = app(
			{ 'a.en.md': flow(['routes/home', 'routes/gone']) },
			all('open').slice(1),
		);
		const { problems, ok } = await checkHelp({
			root,
			config,
			ignore: ['routes/api.*'],
		});
		expect(ok).toBe(false);
		expect(problems.map((p) => p.kind).sort()).toEqual([
			'missing-capture',
			'uncovered-route',
			'unknown-route',
		]);
		expect(
			problems.find((p) => p.kind === 'uncovered-route')?.message,
		).toContain('"posts"');
	});

	test('reports a bad flow file and a stale ignore entry', async () => {
		const root = app({ 'a.en.md': 'nope' }, []);
		const { problems } = await checkHelp({
			root,
			config,
			ignore: ['routes/api.*', 'zzz'],
		});
		const kinds = problems.map((p) => p.kind);
		expect(kinds).toContain('bad-flow');
		expect(kinds).toContain('unused-ignore');
	});

	test('reads app/routes.ts', async () => {
		const root = app({ 'a.en.md': flow(['routes/home']) }, all('open'));
		mkdirSync(join(root, 'app'));
		writeFileSync(
			join(root, 'app/routes.ts'),
			"export default [{ file: 'routes/home.tsx' }];\n",
		);
		expect((await checkHelp({ root })).ok).toBe(true);
	});
});

describe('help check and the CLI', () => {
	test('a README and duplicate ids', async () => {
		const root = app(
			{
				'README.md': 'x',
				'a.en.md': flow(['routes/home']),
				'b.en.md': flow(['posts']),
			},
			all('open'),
		);
		const { problems } = await checkHelp({
			root,
			config,
			ignore: ['routes/api.*'],
		});
		expect(problems.map((p) => p.message).join('\n')).toContain('already used');
		expect(problems.some((p) => p.message.includes('README'))).toBe(false);
	});

	test('the command exits 0 or 1 and prints the problems', async () => {
		const { main } = await import('../../cli/main');
		const root = app({ 'a.en.md': flow(['routes/home']) }, all('open'));
		mkdirSync(join(root, 'app'));
		writeFileSync(
			join(root, 'app/routes.ts'),
			"export default [{ file: 'routes/home.tsx' }, { file: 'routes/x.tsx' }];\n",
		);
		const out: string[] = [];
		const err: string[] = [];
		const io = {
			out: (l: string) => out.push(l),
			err: (l: string) => err.push(l),
		};
		expect(await main(['help', 'check'], root, io)).toBe(1);
		expect(err.join('\n')).toContain('routes/x');
		expect(
			await main(['help', 'check', '--ignore', ' routes/x '], root, io),
		).toBe(0);
		expect(out.join('\n')).toContain('1 flow(s) cover 2 screen route(s)');
		expect(await main(['help', 'nope'], root, io)).toBe(1);
		expect(await main(['help', 'check', '--bad', 'x'], root, io)).toBe(1);
	});
});
