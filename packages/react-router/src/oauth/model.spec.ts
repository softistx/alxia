import { describe, expect, test } from 'bun:test';
import { followableRedirect, requestIdOf } from './model';

describe('requestIdOf', () => {
	test('reads request_id, else request, trimmed', () => {
		expect(requestIdOf(new URL('https://a.test/c?request_id=r1'))).toBe('r1');
		expect(requestIdOf(new URL('https://a.test/c?request=%20r2%20'))).toBe(
			'r2',
		);
		expect(
			requestIdOf(new URL('https://a.test/c?request_id=a&request=b')),
		).toBe('a');
	});

	test('empty or absent is undefined', () => {
		expect(requestIdOf(new URL('https://a.test/c'))).toBeUndefined();
		expect(
			requestIdOf(new URL('https://a.test/c?request_id=%20')),
		).toBeUndefined();
	});
});

describe('followableRedirect', () => {
	test('follows http and https, normalised', () => {
		expect(followableRedirect('https://client.test/cb?code=1')).toBe(
			'https://client.test/cb?code=1',
		);
		expect(followableRedirect('http://127.0.0.1:8080/cb')).toBe(
			'http://127.0.0.1:8080/cb',
		);
	});

	test('refuses other schemes, relative addresses and non-strings', () => {
		for (const value of [
			'javascript:alert(1)',
			'data:text/html,x',
			'myapp://cb',
			'/relative',
			'',
			42,
			null,
			undefined,
		]) {
			expect(followableRedirect(value)).toBeUndefined();
		}
	});
});
