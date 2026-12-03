import { describe, expect, test } from 'bun:test';
import { clavixAccountMessages, clavixAccountUrl, httpUrlOf } from './account';

describe('clavixAccountUrl', () => {
	test('is <issuer>/account', () => {
		expect(clavixAccountUrl('https://clavix.example.com')).toBe(
			'https://clavix.example.com/account',
		);
	});

	test('drops a trailing slash, the query and the fragment, keeps the path', () => {
		expect(clavixAccountUrl('https://clavix.example.com/')).toBe(
			'https://clavix.example.com/account',
		);
		expect(clavixAccountUrl('https://clavix.example.com/t/one///?a=1#x')).toBe(
			'https://clavix.example.com/t/one/account',
		);
	});

	test('accepts http on loopback', () => {
		expect(clavixAccountUrl('http://localhost:4000')).toBe(
			'http://localhost:4000/account',
		);
	});

	test('is null for a missing issuer', () => {
		expect(clavixAccountUrl(undefined)).toBeNull();
		expect(clavixAccountUrl(null)).toBeNull();
		expect(clavixAccountUrl('')).toBeNull();
	});

	test('is null for an invalid issuer', () => {
		expect(clavixAccountUrl('not a url')).toBeNull();
		expect(clavixAccountUrl('/account')).toBeNull();
	});

	test('is null for a scheme other than http and https', () => {
		expect(clavixAccountUrl('javascript:alert(1)')).toBeNull();
		expect(clavixAccountUrl('data:text/html,x')).toBeNull();
		expect(clavixAccountUrl('ftp://clavix.example.com')).toBeNull();
	});
});

test('the account messages have the same keys in both languages', () => {
	expect(Object.keys(clavixAccountMessages.fr).sort()).toEqual(
		Object.keys(clavixAccountMessages.en).sort(),
	);
});

describe('httpUrlOf', () => {
	test('is the normalized address of an http(s) URL', () => {
		expect(httpUrlOf('https://clavix.example.com/security')).toBe(
			'https://clavix.example.com/security',
		);
		expect(httpUrlOf('  https://clavix.example.com  ')).toBe(
			'https://clavix.example.com/',
		);
		expect(httpUrlOf('http://localhost:3000/me')).toBe(
			'http://localhost:3000/me',
		);
	});

	test('normalizes the https:foo form', () => {
		expect(httpUrlOf('https:example.com/x')).toBe('https://example.com/x');
	});

	test.each([
		undefined,
		null,
		'',
		'javascript:alert(1)',
		'data:text/html,x',
		'//evil.test/x',
		'/account',
		'nope',
		'ftp://example.com',
	])('is null for %p', (value) => {
		expect(httpUrlOf(value)).toBeNull();
	});
});
