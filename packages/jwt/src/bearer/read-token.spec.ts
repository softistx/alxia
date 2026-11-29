import { describe, expect, test } from 'bun:test';
import { readToken } from './read-token';

const extras = new Map([['dpop', 'DPoP']]);
const none = new Map<string, string>();

const req = (headers: Record<string, string>) =>
	new Request('http://x.test/', { headers });

describe('readToken', () => {
	test('reads a Bearer token without case', () => {
		expect(
			readToken(req({ authorization: 'bearer abc' }), none, undefined),
		).toEqual({
			token: 'abc',
			scheme: 'Bearer',
			from: 'headers',
		});
	});

	test('reads an extension scheme only when extras are set, under its declared name', () => {
		const request = req({ authorization: 'dpop abc' });
		expect(readToken(request, extras, undefined)).toEqual({
			token: 'abc',
			scheme: 'DPoP',
			from: 'headers',
		});
		expect(readToken(request, none, undefined)).toBe('missing');
	});

	test('a header that names Bearer or a known scheme without a token refuses, the cookie is not tried', () => {
		const cookie = 'session=t';
		for (const authorization of ['Bearer', 'bearer ', 'DPoP', 'DPoP a b']) {
			expect(readToken(req({ authorization, cookie }), extras, 'session')).toBe(
				'missing',
			);
		}
		expect(
			readToken(req({ authorization: 'Bearer', cookie }), none, 'session'),
		).toBe('missing');
	});

	test('falls back to the cookie when there is no header', () => {
		expect(readToken(req({ cookie: 'session=t' }), extras, 'session')).toEqual({
			token: 't',
			scheme: 'cookie',
			from: 'cookies',
		});
		expect(readToken(req({ cookie: 'other=t' }), extras, 'session')).toBe(
			'missing',
		);
		expect(readToken(req({ cookie: 'session=t' }), extras, undefined)).toBe(
			'missing',
		);
	});

	test('another scheme is ignored, the cookie is read', () => {
		expect(
			readToken(
				req({ authorization: 'Basic x', cookie: 'session=t' }),
				extras,
				'session',
			),
		).toEqual({ token: 't', scheme: 'cookie', from: 'cookies' });
		expect(
			readToken(req({ authorization: 'Basic x' }), extras, undefined),
		).toBe('missing');
	});

	test('a known scheme is not read when it is not declared', () => {
		expect(
			readToken(
				req({ authorization: 'DPoP abc', cookie: 'session=t' }),
				none,
				'session',
			),
		).toEqual({ token: 't', scheme: 'cookie', from: 'cookies' });
	});
});
