import { describe, expect, test } from 'bun:test';
import { type ConnectionSlice, connectionPage } from './connection-page';

/** A cursor-paged API over `total` rows whose cursor is the next index. */
function api(total: number, cap = 100) {
	const calls: { first: number; after: string | null }[] = [];
	const all = Array.from({ length: total }, (_, i) => i + 1);
	const fetchPage = async (
		first: number,
		after: string | null,
	): Promise<ConnectionSlice<number>> => {
		calls.push({ first, after });
		if (first > cap) throw new Error(`first ${first} over the cap ${cap}`);
		const start = after === null ? 0 : Number(after);
		const rows = all.slice(start, start + first);
		const end = start + rows.length;
		return {
			rows,
			connection: {
				totalCount: total,
				pageInfo: {
					hasNextPage: end < total,
					endCursor: rows.length ? String(end) : null,
				},
			},
		};
	};
	return { calls, fetchPage };
}

describe('connectionPage', () => {
	test('the first page is one call', async () => {
		const { calls, fetchPage } = api(45);
		expect(await connectionPage(1, 20, fetchPage)).toEqual({
			rows: Array.from({ length: 20 }, (_, i) => i + 1),
			total: 45,
			page: 1,
			pageCount: 3,
			skip: 0,
		});
		expect(calls).toEqual([{ first: 20, after: null }]);
	});

	test('a later page walks the cursors and returns that page alone', async () => {
		const { calls, fetchPage } = api(45);
		const result = await connectionPage(3, 20, fetchPage);
		expect(result.rows).toEqual([41, 42, 43, 44, 45]);
		expect(result).toMatchObject({
			total: 45,
			page: 3,
			pageCount: 3,
			skip: 40,
		});
		expect(calls).toEqual([{ first: 60, after: null }]);
	});

	test('first never exceeds maxFirst (default 100)', async () => {
		const { calls, fetchPage } = api(500);
		const result = await connectionPage(7, 50, fetchPage);
		expect(result.rows[0]).toBe(301);
		expect(result.rows).toHaveLength(50);
		expect(calls.map((call) => call.first)).toEqual([100, 100, 100, 50]);
		expect(calls.map((call) => call.after)).toEqual([
			null,
			'100',
			'200',
			'300',
		]);

		const capped = api(500, 30);
		const small = await connectionPage(2, 50, capped.fetchPage, {
			maxFirst: 30,
		});
		expect(small.rows[0]).toBe(51);
		expect(capped.calls.map((call) => call.first)).toEqual([30, 30, 30, 10]);
	});

	test('a page past the last gives the last page, without a second walk', async () => {
		const { calls, fetchPage } = api(45);
		const result = await connectionPage(9, 20, fetchPage);
		expect(result).toMatchObject({
			page: 3,
			pageCount: 3,
			skip: 40,
			total: 45,
		});
		expect(result.rows).toEqual([41, 42, 43, 44, 45]);
		expect(calls).toEqual([{ first: 100, after: null }]);
	});

	test('an empty connection is page 1 of 1 with no rows', async () => {
		const { fetchPage } = api(0);
		expect(await connectionPage(4, 20, fetchPage)).toEqual({
			rows: [],
			total: 0,
			page: 1,
			pageCount: 1,
			skip: 0,
		});
	});

	test('stops on a next page with no cursor or no rows', async () => {
		let calls = 0;
		const result = await connectionPage(2, 10, async () => {
			calls += 1;
			return {
				rows: [],
				connection: {
					totalCount: 30,
					pageInfo: { hasNextPage: true, endCursor: 'same' },
				},
			};
		});
		expect(calls).toBe(1);
		expect(result).toMatchObject({ rows: [], page: 2, total: 30 });

		const noCursor = await connectionPage(2, 2, async () => ({
			rows: [1, 2],
			connection: { totalCount: 10, pageInfo: { hasNextPage: true } },
		}));
		expect(noCursor.rows).toEqual([]);

		let repeated = 0;
		await connectionPage(5, 2, async () => {
			repeated += 1;
			return {
				rows: [1],
				connection: {
					totalCount: 10,
					pageInfo: { hasNextPage: true, endCursor: 'stuck' },
				},
			};
		});
		expect(repeated).toBe(2);
	});

	test('keeps no more than the page when the API answers more than first', async () => {
		const result = await connectionPage(1, 2, async () => ({
			rows: [1, 2, 3, 4],
			connection: {
				totalCount: 4,
				pageInfo: { hasNextPage: false, endCursor: '4' },
			},
		}));
		expect(result.rows).toEqual([1, 2]);
	});

	test('refuses a wanted page, a page size or a maxFirst under 1', async () => {
		const { fetchPage } = api(10);
		for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
			await expect(connectionPage(bad, 10, fetchPage)).rejects.toThrow(
				RangeError,
			);
			await expect(connectionPage(1, bad, fetchPage)).rejects.toThrow(
				RangeError,
			);
			await expect(
				connectionPage(1, 10, fetchPage, { maxFirst: bad }),
			).rejects.toThrow(RangeError);
		}
	});

	test('passes the error of fetchPage through', async () => {
		const boom = new Error('boom');
		await expect(
			connectionPage(1, 10, async () => {
				throw boom;
			}),
		).rejects.toBe(boom);
	});
});
