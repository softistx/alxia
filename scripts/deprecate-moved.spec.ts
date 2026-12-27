import { describe, expect, test } from 'bun:test';
import {
	isDeprecatable,
	MOVED,
	type Npm,
	plan,
	run,
	waitForPublished,
	waitFromEnv,
} from './deprecate-moved';

function fake(
	published: Record<string, string>,
	deprecated: Record<string, (string | undefined)[]>,
): Npm & { calls: string[] } {
	const calls: string[] = [];
	return {
		calls,
		latestVersion: async (n) => published[n] ?? null,
		deprecations: async (n) => deprecated[n] ?? [],
		deprecate: async (n, m) => {
			calls.push(`${n} ${m}`);
		},
	};
}

const quiet = () => {};

describe('deprecate-moved', () => {
	test('maps core to @softistx/alxia and the rest to @softistx/alxia-<x>', () => {
		const moved = Object.fromEntries(MOVED);
		expect(Object.keys(moved)).toHaveLength(30);
		expect(moved['@alxia/core']).toBe('@softistx/alxia');
		expect(moved['@alxia/graphql']).toBe('@softistx/alxia-graphql');
		expect(moved['@alxia/react-router']).toBe('@softistx/alxia-react-router');
		for (const [old, next] of MOVED) {
			if (old === '@alxia/core') continue;
			// The one retired name: its package is now openapi.
			if (old === '@alxia/openapi-routes') {
				expect(next).toBe('@softistx/alxia-openapi');
				continue;
			}
			expect(next).toBe(`@softistx/alxia-${old.slice('@alxia/'.length)}`);
		}
	});

	// Packages created after the rename never had an old name: they are not on MOVED.
	const NEW_PACKAGES = [
		'@softistx/alxia-payix',
		'@softistx/alxia-inquiry',
		'@softistx/alxia-operators',
	];

	test('lists every package of the workspace, except the ones created after the rename', async () => {
		const names = new Set<string>();
		for await (const file of new Bun.Glob('packages/*/package.json').scan(
			new URL('..', import.meta.url).pathname,
		)) {
			const manifest = await Bun.file(
				new URL(`../${file}`, import.meta.url),
			).json();
			names.add(manifest.name);
		}
		for (const added of NEW_PACKAGES) names.delete(added);
		expect(new Set(MOVED.map(([, next]) => next))).toEqual(names);
	});

	test('never lists a @softistx/* name as an old name', () => {
		for (const [old] of MOVED) expect(old.startsWith('@alxia/')).toBe(true);
	});

	test('skips every pair while the new names are not on npm', async () => {
		const npm = fake({}, { '@alxia/core': [undefined] });
		const out = await run(npm, false, quiet);
		expect(out.every((o) => o.action === 'skip-new-not-published')).toBe(true);
		expect(npm.calls).toEqual([]);
	});

	test('deprecates when the new name is published and a version is not marked', async () => {
		const npm = fake(
			{ '@softistx/alxia': '0.28.0' },
			{ '@alxia/core': ['moved to @softistx/alxia', undefined] },
		);
		await run(npm, false, quiet);
		expect(npm.calls).toEqual(['@alxia/core moved to @softistx/alxia']);
	});

	test('skips a name whose versions all carry the message (idempotent)', async () => {
		const npm = fake(
			{ '@softistx/alxia-jwt': '0.9.0' },
			{
				'@alxia/jwt': [
					'moved to @softistx/alxia-jwt',
					'moved to @softistx/alxia-jwt',
				],
			},
		);
		const out = await plan(npm);
		expect(out.find((o) => o.old === '@alxia/jwt')?.action).toBe(
			'skip-already-deprecated',
		);
	});

	test('skips an old name that is not on npm', async () => {
		const out = await plan(fake({ '@softistx/alxia-records': '0.2.0' }, {}));
		expect(out.find((o) => o.old === '@alxia/records')?.action).toBe(
			'skip-old-not-published',
		);
	});

	test('--dry-run never calls deprecate', async () => {
		const npm = fake(
			{ '@softistx/alxia': '0.28.0' },
			{ '@alxia/core': [undefined] },
		);
		const lines: string[] = [];
		await run(npm, true, (l) => lines.push(l));
		expect(npm.calls).toEqual([]);
		expect(lines.join('\n')).toContain('dry-run');
	});

	test('deprecates a name whose versions carry another message', async () => {
		const npm = fake(
			{ '@softistx/alxia-cors': '0.4.0' },
			{ '@alxia/cors': ['other message'] },
		);
		await run(npm, false, quiet);
		expect(npm.calls).toEqual(['@alxia/cors moved to @softistx/alxia-cors']);
	});

	test('rejects when npm cannot be read, and deprecates nothing', async () => {
		const npm = fake({ '@softistx/alxia': '0.28.0' }, {});
		npm.deprecations = async () => {
			throw new Error('npm answered 500');
		};
		await expect(run(npm, false, quiet)).rejects.toThrow('npm answered 500');
		expect(npm.calls).toEqual([]);
	});

	test('never touches a @softistx/* name, even when it is published and unmarked', async () => {
		const npm = fake(
			{ '@softistx/redis': '0.24.0', '@softistx/alxia': '0.28.0' },
			{ '@softistx/redis': [undefined], '@alxia/core': [undefined] },
		);
		const out = await run(npm, false, quiet, [
			['@softistx/redis', '@softistx/alxia-redis'],
			['@softistx/alxia-redis', '@softistx/alxia'],
			['@alxia/core', '@softistx/alxia'],
		]);
		expect(out.map((o) => o.action)).toEqual([
			'skip-not-an-alxia-name',
			'skip-not-an-alxia-name',
			'deprecate',
		]);
		expect(npm.calls).toEqual(['@alxia/core moved to @softistx/alxia']);
		expect(isDeprecatable('@softistx/redis')).toBe(false);
		expect(isDeprecatable('@softistx/alxia')).toBe(false);
		expect(isDeprecatable('@alxia/core')).toBe(true);
	});

	describe('waiting for the new name', () => {
		const one = [['@alxia/core', '@softistx/alxia']] as const;

		test('absent, then present: waits, then deprecates', async () => {
			const base = fake({}, { '@alxia/core': [undefined] });
			let checks = 0;
			const npm: Npm = {
				...base,
				latestVersion: async (n) =>
					n === '@softistx/alxia' && ++checks > 2 ? '0.28.0' : null,
			};
			const slept: number[] = [];
			const waiting = waitForPublished(npm, {
				intervalMs: 15_000,
				budgetMs: 300_000,
				sleep: async (ms) => {
					slept.push(ms);
				},
			});
			const out = await run(waiting, false, quiet, one);
			expect(out[0]?.action).toBe('deprecate');
			expect(base.calls).toEqual(['@alxia/core moved to @softistx/alxia']);
			expect(slept).toEqual([15_000, 15_000]);
		});

		test('never present: skips within one shared budget and deprecates nothing', async () => {
			const base = fake({}, { '@alxia/core': [undefined] });
			let slept = 0;
			const waiting = waitForPublished(base, {
				intervalMs: 15_000,
				budgetMs: 60_000,
				sleep: async (ms) => {
					slept += ms;
				},
			});
			const out = await run(waiting, false, quiet);
			expect(out.every((o) => o.action === 'skip-new-not-published')).toBe(
				true,
			);
			expect(base.calls).toEqual([]);
			expect(slept).toBe(60_000);
		});

		test('a zero budget checks once without sleeping; the default is 5 min', async () => {
			const wait = waitFromEnv({ DEPRECATE_WAIT_SECONDS: '0' });
			expect(wait.budgetMs).toBe(0);
			const npm = waitForPublished(fake({}, {}), {
				...wait,
				sleep: async () => {
					throw new Error('must not sleep');
				},
			});
			expect(await npm.latestVersion('@softistx/alxia')).toBeNull();
			expect(waitFromEnv({}).budgetMs).toBe(300_000);
			expect(waitFromEnv({}).intervalMs).toBe(15_000);
		});
	});
});
