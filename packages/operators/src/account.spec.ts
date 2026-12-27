import { describe, expect, it } from 'bun:test';
import { actorOf, normalizeEmail } from './account';

describe('account', () => {
	it('names an account by identifiers only', () => {
		expect(actorOf({ issuer: 'https://id.example', subject: 'u1' })).toBe(
			'https://id.example#u1',
		);
	});

	it('compares addresses trimmed and in lower case', () => {
		expect(normalizeEmail(' Ada@Example.COM ')).toBe('ada@example.com');
	});
});
