import { describe, expect, test } from 'bun:test';
import { batchLoader, clearRequestCache } from './index';

const rows = (keys: number[]) =>
	new Map(keys.map((k) => [k, `row ${k}`] as const));

describe('batchLoader', () => {
	test('loads the keys asked in one tick with one call', async () => {
		const ctx = {};
		const calls: number[][] = [];
		const load = async (keys: number[]) => {
			calls.push(keys);
			return rows(keys);
		};
		const results = await Promise.all(
			[1, 2, 3].map((k) => batchLoader(ctx, 'rows', load)(k)),
		);
		expect(results).toEqual(['row 1', 'row 2', 'row 3']);
		expect(calls).toEqual([[1, 2, 3]]);
	});

	test('de-duplicates keys', async () => {
		const ctx = {};
		const calls: number[][] = [];
		const load = async (keys: number[]) => {
			calls.push(keys);
			return rows(keys);
		};
		const loader = batchLoader(ctx, 'rows', load);
		const results = await Promise.all([loader(2), loader(1), loader(2)]);
		expect(results).toEqual(['row 2', 'row 1', 'row 2']);
		expect(calls).toEqual([[2, 1]]);
	});

	test('many returns values in the order asked', async () => {
		const ctx = {};
		const loader = batchLoader(ctx, 'rows', async (keys: number[]) =>
			rows([...keys].reverse()),
		);
		expect(await loader.many([3, 1, 2, 1])).toEqual([
			'row 3',
			'row 1',
			'row 2',
			'row 1',
		]);
	});

	test('a later tick is a new batch, nothing is cached', async () => {
		const ctx = {};
		const calls: number[][] = [];
		const loader = batchLoader(ctx, 'rows', async (keys: number[]) => {
			calls.push(keys);
			return rows(keys);
		});
		await loader(1);
		await loader(1);
		expect(calls).toEqual([[1], [1]]);
	});

	test('requests do not share batches', async () => {
		const calls: number[][] = [];
		const load = async (keys: number[]) => {
			calls.push(keys);
			return rows(keys);
		};
		const a = {};
		const b = {};
		await Promise.all([
			batchLoader(a, 'rows', load)(1),
			batchLoader(b, 'rows', load)(2),
		]);
		expect(calls).toEqual([[1], [2]]);
	});

	test('names keep loaders of one request apart', async () => {
		const ctx = {};
		const [a, b] = await Promise.all([
			batchLoader(
				ctx,
				'a',
				async (k: number[]) => new Map(k.map((x) => [x, 'a'] as const)),
			)(1),
			batchLoader(
				ctx,
				'b',
				async (k: number[]) => new Map(k.map((x) => [x, 'b'] as const)),
			)(1),
		]);
		expect([a, b]).toEqual(['a', 'b']);
	});

	test('an Error value rejects that key only', async () => {
		const ctx = {};
		const loader = batchLoader<number, string>(ctx, 'rows', async (keys) => {
			const out = rows(keys) as Map<number, string | Error>;
			out.set(2, new Error('no access to 2'));
			return out;
		});
		const settled = await Promise.allSettled([loader(1), loader(2), loader(3)]);
		expect(settled[0]).toEqual({ status: 'fulfilled', value: 'row 1' });
		expect(settled[1]?.status).toBe('rejected');
		expect((settled[1] as PromiseRejectedResult).reason.message).toBe(
			'no access to 2',
		);
		expect(settled[2]).toEqual({ status: 'fulfilled', value: 'row 3' });
	});

	test('a failing load rejects every caller, the next tick works', async () => {
		const ctx = {};
		let fail = true;
		const loader = batchLoader<number, string>(ctx, 'rows', async (keys) => {
			if (fail) throw new Error('db down');
			return rows(keys);
		});
		const settled = await Promise.allSettled([loader(1), loader(2)]);
		expect(settled.map((s) => s.status)).toEqual(['rejected', 'rejected']);
		fail = false;
		expect(await loader(1)).toBe('row 1');
	});

	test('a load that throws synchronously rejects the callers', async () => {
		const ctx = {};
		const loader = batchLoader<number, string>(ctx, 'rows', () => {
			throw new Error('sync');
		});
		await expect(loader(1)).rejects.toThrow('sync');
	});

	test('a missing key is undefined, or the fallback', async () => {
		const ctx = {};
		const plain = batchLoader<number, string>(
			ctx,
			'plain',
			async () => new Map(),
		);
		const value: string | undefined = await plain(9);
		expect(value).toBeUndefined();
		const lists = batchLoader<number, string[]>(
			ctx,
			'lists',
			async () => new Map(),
			{
				fallback: () => [],
			},
		);
		const list: string[] = await lists(9);
		expect(list).toEqual([]);
	});

	test('survives clearRequestCache for calls already in flight', async () => {
		const ctx = {};
		const loader = batchLoader(ctx, 'rows', async (keys: number[]) =>
			rows(keys),
		);
		const pending = loader(1);
		clearRequestCache(ctx);
		expect(await pending).toBe('row 1');
	});
});
