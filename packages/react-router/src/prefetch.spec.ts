import { describe, expect, test } from 'bun:test';
import { refusedPrefetch } from './oidc/ahead';
import { isPrefetch } from './prefetch';

const request = (headers: Record<string, string>) =>
	new Request('https://app.test/x', { headers });

describe('isPrefetch', () => {
	test('reads Sec-Purpose, or Purpose', () => {
		expect(isPrefetch(request({ 'sec-purpose': 'prefetch' }))).toBe(true);
		expect(isPrefetch(request({ 'sec-purpose': 'prefetch;prerender' }))).toBe(
			true,
		);
		expect(isPrefetch(request({ purpose: 'prefetch' }))).toBe(true);
	});

	test('is false for a click', () => {
		expect(isPrefetch(request({}))).toBe(false);
		expect(isPrefetch(request({ purpose: 'preview' }))).toBe(false);
	});

	test('a refused prefetch is kept by no cache', () => {
		const response = refusedPrefetch();
		expect(response.status).toBe(503);
		expect(response.headers.get('cache-control')).toBe('no-store');
	});
});
