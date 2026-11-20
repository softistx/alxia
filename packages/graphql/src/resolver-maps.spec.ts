/**
 * `createSchema` is graxia's and takes `resolvers: R | readonly R[]`, merged
 * per type and field. These specs pin what an alxia app relies on: two maps
 * touching one type, a duplicate field refused (never "last wins"), a single
 * map unchanged, and `freshPerMutation` over an array.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from '@graxia/core';
import { freshPerMutation, graphql } from './index';

const typeDefs =
	'type Query { a: String b: String } type Mutation { m: String }';
const run = async (
	schema: ReturnType<ReturnType<typeof createSchema>>,
	query: string,
) => {
	const res = (await graphql(alxia(), { schema, csrf: false }).request(
		`/graphql?query=${encodeURIComponent(query)}`,
	)) as Response;
	return res.json() as Promise<{ data?: Record<string, unknown> }>;
};

describe('an array of resolver maps', () => {
	test('two maps touching Query are merged', async () => {
		const schema = createSchema()({
			typeDefs,
			resolvers: [{ Query: { a: () => 'A' } }, { Query: { b: () => 'B' } }],
		});
		expect((await run(schema, '{ a b }')).data).toEqual({ a: 'A', b: 'B' });
	});

	test('a field defined twice throws at schema build, in any order (no last wins)', () => {
		const build = (first: string, second: string) => () =>
			createSchema()({
				typeDefs,
				resolvers: [
					{ Query: { a: () => first } },
					{ Query: { a: () => second } },
				],
			});
		expect(build('1', '2')).toThrow(/Query\.a/);
		expect(build('2', '1')).toThrow(/Query\.a/);
	});

	test('a single map behaves as before', async () => {
		const schema = createSchema()({
			typeDefs,
			resolvers: { Query: { a: () => 'A', b: () => 'B' } },
		});
		expect((await run(schema, '{ a b }')).data).toEqual({ a: 'A', b: 'B' });
	});

	test('freshPerMutation over the array keeps the maps mergeable', async () => {
		const schema = createSchema()({
			typeDefs,
			resolvers: freshPerMutation([
				{ Query: { a: () => 'A' } },
				{ Query: { b: () => 'B' }, Mutation: { m: () => 'M' } },
			]),
		});
		expect((await run(schema, '{ a b }')).data).toEqual({ a: 'A', b: 'B' });
	});
});
