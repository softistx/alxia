import { describe, expect, it } from 'bun:test';
import { newToken, parseToken, secretMatches } from './token';

describe('token', () => {
	const id = 'a'.repeat(24);

	it('splits into its invitation and a secret that matches the hash', () => {
		const { token, tokenHash } = newToken(id);
		const parsed = parseToken(token);
		expect(parsed?.invitationId).toBe(id);
		expect(secretMatches(parsed?.secret ?? '', tokenHash)).toBe(true);
		expect(tokenHash).not.toContain(parsed?.secret ?? '');
	});

	it('reads an id that is a lowercase uuid', () => {
		const uuid = '0198c0de-7a1b-7c2d-9e3f-0a1b2c3d4e5f';
		expect(parseToken(newToken(uuid).token)?.invitationId).toBe(uuid);
		expect(parseToken(newToken(uuid.toUpperCase()).token)).toBeNull();
	});

	it('matches no other secret', () => {
		const { tokenHash } = newToken(id);
		const other = parseToken(newToken(id).token);
		expect(secretMatches(other?.secret ?? '', tokenHash)).toBe(false);
		expect(secretMatches('x', '')).toBe(false);
	});

	it('reads nothing from what is not a token', () => {
		for (const token of ['', 'abc', `${id}.short`, `zz.${'a'.repeat(43)}`]) {
			expect(parseToken(token)).toBeNull();
		}
	});
});
