/** Compile-time checks: a map inside `freshPerMutation` stays checked by `createSchema`. */
import { describe, expect, test } from 'bun:test';
import { createSchema } from '@softistx/graxia';
import { freshPerMutation } from './index';

interface Ctx {
	readonly viewer: string;
}

const typeDefs = 'type Query { a: String b: String }';

describe('freshPerMutation types', () => {
	test('a right ctx key compiles', () => {
		const schema = createSchema<Ctx>()({
			typeDefs,
			resolvers: freshPerMutation([
				{ Query: { a: (_p, _a, ctx) => ctx.viewer } },
				{ Query: { b: () => 'B' } },
			]),
		});
		expect(schema.getQueryType()?.getFields()['a']).toBeDefined();
	});

	test('a wrong ctx key or a non-map element does not compile', () => {
		const wrongKey = () =>
			createSchema<Ctx>()({
				typeDefs,
				resolvers: freshPerMutation([
					// @ts-expect-error `nope` is not on Ctx
					{ Query: { a: (_p, _a, ctx) => ctx.nope } },
				]),
			});
		const nonMap = () =>
			createSchema<Ctx>()({
				typeDefs,
				// @ts-expect-error an array element must be a resolver map
				resolvers: freshPerMutation([42]),
			});
		expect(typeof wrongKey).toBe('function');
		expect(typeof nonMap).toBe('function');
	});
});
