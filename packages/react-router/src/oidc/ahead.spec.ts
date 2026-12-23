import { describe, expect, test } from 'bun:test';
import { isPrefetch as main } from '../prefetch';
import { isPrefetch } from './ahead';

describe('isPrefetch', () => {
	test("answers as the main entry's", () => {
		const all: Record<string, string>[] = [
			{},
			{ 'sec-purpose': 'prefetch' },
			{ 'sec-purpose': 'prefetch;prerender' },
			{ purpose: ' Prefetch' },
			{ 'sec-purpose': 'prefetched' },
			{ 'sec-purpose': 'other', purpose: 'prefetch' },
		];
		const read = (path: string) =>
			all.map((headers) => {
				const request = new Request(`http://ui.test${path}`, { headers });
				const own = isPrefetch(request);
				expect(own).toBe(main(request));
				return own;
			});
		expect(read('/x.data')).toEqual([false, true, true, true, false, false]);
		expect(read('/x')).toEqual([false, true, true, false, false, false]);
	});
});
