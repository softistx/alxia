import { describe, expect, test } from 'bun:test';
import { refusedPrefetch } from './oidc/ahead';
import { isPrefetch } from './prefetch';

const request = (headers: Record<string, string>, path = '/x') =>
	new Request(`https://app.test${path}`, { headers });

describe('isPrefetch', () => {
	test('reads Sec-Purpose on every request', () => {
		for (const path of ['/x', '/x.data']) {
			const sent = (value: string) =>
				isPrefetch(request({ 'sec-purpose': value }, path));
			expect(sent('prefetch')).toBe(true);
			expect(sent('prefetch;prerender')).toBe(true);
		}
	});

	test('reads the legacy Purpose on a .data request only', () => {
		const legacy = { purpose: 'prefetch' };
		expect(isPrefetch(request(legacy, '/x.data?page=2'))).toBe(true);
		expect(isPrefetch(request(legacy, '/_root.data'))).toBe(true);
		expect(isPrefetch(request(legacy, '/x/_.data'))).toBe(true);
		expect(isPrefetch(request(legacy, '/x'))).toBe(false);
		expect(isPrefetch(request(legacy, '/x?as=.data'))).toBe(false);
	});

	test('Sec-Purpose, when sent, is what counts', () => {
		const headers = { 'sec-purpose': 'other', purpose: 'prefetch' };
		expect(isPrefetch(request(headers, '/x.data'))).toBe(false);
	});

	test('is false for a click', () => {
		expect(isPrefetch(request({}))).toBe(false);
		expect(isPrefetch(request({}, '/x.data'))).toBe(false);
		expect(isPrefetch(request({ purpose: 'preview' }, '/x.data'))).toBe(false);
	});

	test('a refused prefetch is kept by no cache', () => {
		const response = refusedPrefetch();
		expect(response.status).toBe(503);
		expect(response.headers.get('cache-control')).toBe('no-store');
	});
});
