/** Compile-time checks: a map inside `freshPerMutation` stays checked. */
import { describe, expect, test } from 'bun:test';
import { createSchema } from '@graxia/core';
import { freshPerMutation } from './index';

interface Ctx {
	readonly viewer: string;
}

const typeDefs = 'type Query { a: String b: String }';

describe('freshPerMutation types', () => {
	test('a right ctx key compiles and a wrong one or a non-map does not', () => {
		createSchema<Ctx>()({
			typeDefs,
			resolvers: freshPerMutation([
				{ Query: { a: (_p, _a, ctx) => ctx.viewer } },
				{ Query: { b: () => 'B' } },
			]),
		});
		expect(() =>
			createSchema<Ctx>()({
				typeDefs,
				resolvers: freshPerMutation([
					// @ts-expect-error `nope` is not on Ctx
					{ Query: { a: (_p, _a, ctx) => ctx.nope } },
				]),
			}),
		).toThrow();
		// @ts-expect-error an array element must be a resolver map
		const bad: unknown = () => freshPerMutation([42]);
		expect(typeof bad).toBe('function');
	});
});
