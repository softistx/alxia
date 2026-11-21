import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	appendChangesetsOutput,
	changesetsGitTagEvent,
	inDependencyOrder,
	isPublished,
	readPackages,
	requireTokenInCi,
} from './publish';

describe('changesets/action@v2 output', () => {
	const dirs: string[] = [];
	afterAll(() =>
		Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))),
	);

	test('emits one NDJSON git-tag event per line', () => {
		const line = changesetsGitTagEvent(
			'@softistx/alxia-shared',
			'@softistx/alxia-shared@1.2.3',
		);
		expect(line.endsWith('\n')).toBe(true);
		expect(JSON.parse(line)).toEqual({
			type: 'git-tag',
			tag: '@softistx/alxia-shared@1.2.3',
			packageName: '@softistx/alxia-shared',
		});
	});

	test('appends events so a second publish does not clobber the first', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'changesets-output-'));
		dirs.push(dir);
		const path = join(dir, 'output.ndjson');
		await appendChangesetsOutput(
			path,
			'@softistx/alxia-i18n',
			'@softistx/alxia-i18n@1.0.3',
		);
		await appendChangesetsOutput(
			path,
			'@softistx/alxia-shared',
			'@softistx/alxia-shared@1.0.4',
		);
		const raw = await readFile(path, 'utf8');
		const events = raw
			.trim()
			.split('\n')
			.map((line) => JSON.parse(line));
		expect(events).toEqual([
			{
				type: 'git-tag',
				tag: '@softistx/alxia-i18n@1.0.3',
				packageName: '@softistx/alxia-i18n',
			},
			{
				type: 'git-tag',
				tag: '@softistx/alxia-shared@1.0.4',
				packageName: '@softistx/alxia-shared',
			},
		]);
	});
});

describe('isPublished', () => {
	const answer = (status: number) =>
		(async () => new Response('{}', { status })) as unknown as typeof fetch;

	test('a 404 means not published, a 200 means published', async () => {
		expect(await isPublished('@a/b', '1.0.0', answer(404))).toBe(false);
		expect(await isPublished('@a/b', '1.0.0', answer(200))).toBe(true);
	});

	test('401, 403 and 500 throw instead of reading as not published', async () => {
		for (const status of [401, 403, 500]) {
			await expect(
				isPublished('@a/b', '1.0.0', answer(status)),
			).rejects.toThrow(`npm answered ${status}`);
		}
	});

	test('sends NPM_TOKEN as a bearer when set', async () => {
		let auth: string | null = 'unset';
		const spy = (async (_u: string, init?: RequestInit) => {
			auth = new Headers(init?.headers).get('authorization');
			return new Response('{}', { status: 404 });
		}) as unknown as typeof fetch;
		const before = process.env.NPM_TOKEN;
		process.env.NPM_TOKEN = 't0k';
		try {
			await isPublished('@a/b', '1.0.0', spy);
		} finally {
			if (before === undefined) delete process.env.NPM_TOKEN;
			else process.env.NPM_TOKEN = before;
		}
		expect(auth).toBe('Bearer t0k');
	});
});

describe('requireTokenInCi', () => {
	test('refuses an empty token in CI only', () => {
		expect(() => requireTokenInCi({ CI: 'true', NPM_TOKEN: '' })).toThrow(
			'NPM_TOKEN is empty',
		);
		expect(() =>
			requireTokenInCi({ CI: 'true', NPM_TOKEN: 'x' }),
		).not.toThrow();
		expect(() => requireTokenInCi({})).not.toThrow();
	});
});

describe('readPackages', () => {
	test('publishes packages/* alone, never an example', async () => {
		const pkgs = await readPackages();
		expect(pkgs.length).toBeGreaterThan(0);
		for (const pkg of pkgs) {
			expect(pkg.name).toStartWith('@softistx/alxia');
			expect(pkg.dir).toContain('/packages/');
		}
	});
});

describe('inDependencyOrder', () => {
	test('publishes @softistx/alxia-create after every package its projects install', async () => {
		const order = inDependencyOrder(await readPackages()).map((p) => p.name);
		const create = order.indexOf('@softistx/alxia-create');
		expect(create).toBeGreaterThan(-1);
		for (const name of ['@softistx/alxia', '@softistx/alxia-react-router']) {
			expect(order.indexOf(name)).toBeLessThan(create);
		}
	});
});
