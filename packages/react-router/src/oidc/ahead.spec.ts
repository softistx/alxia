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
		const read = all.map((headers) => {
			const request = new Request('http://ui.test/x', { headers });
			return [isPrefetch(request), main(request)];
		});
		expect(read.map(([own]) => own)).toEqual(read.map(([, other]) => other));
		expect(read.map(([own]) => own)).toEqual([
			false,
			true,
			true,
			true,
			false,
			false,
		]);
	});
});
