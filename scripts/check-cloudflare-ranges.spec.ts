import { expect, test } from 'bun:test';
import {
	drift,
	type Fetch,
	fetchList,
	parseList,
} from './check-cloudflare-ranges';

const answering =
	(...bodies: (string | Error | number)[]): Fetch =>
	async () => {
		const next = bodies.shift() ?? new Error('no more answers');
		if (next instanceof Error) throw next;
		if (typeof next === 'number') return new Response('', { status: next });
		return new Response(next);
	};

test('parseList keeps one lowercase range per line', () => {
	expect(parseList('1.0.0.0/8\r\n\n2400:CB00::/32\n')).toEqual([
		'1.0.0.0/8',
		'2400:cb00::/32',
	]);
});

test('drift names what was added and what was removed, case apart', () => {
	expect(drift(['a', 'b'], ['b', 'c'])).toEqual({
		added: ['c'],
		removed: ['a'],
	});
	expect(drift(['2400:cb00::/32'], ['2400:CB00::/32'])).toEqual({
		added: [],
		removed: [],
	});
});

test('fetchList returns the ranges, retrying once', async () => {
	expect(
		await fetchList('u', answering('1.0.0.0/8\n2400:cb00::/32\n')),
	).toEqual(['1.0.0.0/8', '2400:cb00::/32']);
	expect(
		await fetchList('u', answering(new Error('reset'), '1.0.0.0/8')),
	).toEqual(['1.0.0.0/8']);
});

test('fetchList fails "fetch failed" on an error twice, a status, an empty list or a line that is no CIDR', async () => {
	for (const fetcher of [
		answering(new Error('a'), new Error('b')),
		answering(500, 503),
		answering('\n', '\n'),
		answering('<html>', '<html>'),
		answering('1.0.0.0/8\nnot-a-range', 'nope'),
	]) {
		await expect(fetchList('u', fetcher)).rejects.toThrow('fetch failed');
	}
});
