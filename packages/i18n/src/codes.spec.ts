import { describe, expect, test } from 'bun:test';
import { defineCodes } from './codes';

describe('defineCodes', () => {
	test('writes <area>.errors.<slug> literals', () => {
		const codes = defineCodes('nodes', ['not-found', 'locked']);
		expect(codes).toEqual(['nodes.errors.not-found', 'nodes.errors.locked']);
		const first: 'nodes.errors.not-found' | 'nodes.errors.locked' | undefined =
			codes[0];
		expect(first).toBe('nodes.errors.not-found');
	});

	test('the union type is the declared slugs', () => {
		const codes = defineCodes('auth', ['forbidden']);
		type Code = (typeof codes)[number];
		const ok: Code = 'auth.errors.forbidden';
		// @ts-expect-error not a declared slug
		const bad: Code = 'auth.errors.other';
		expect([ok, bad]).toHaveLength(2);
	});
});
