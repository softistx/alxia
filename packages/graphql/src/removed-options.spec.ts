/** The options of the Yoga endpoint that are gone are refused with the fix, where graphql() is declared. */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { graphqlExecutor } from './executor';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { hello: String }',
	resolvers: { Query: { hello: () => 'world' } },
});

const REMOVED = {
	logging: 'onUnexpected',
	requestId: 'never echoes the client',
	cors: '@softistx/alxia-cors',
	sameOrigin: 'csrf: { sameOrigin: true }',
} as const;

describe('removed options', () => {
	for (const [name, fix] of Object.entries(REMOVED)) {
		test(`${name} throws a TypeError that names ${fix}`, () => {
			const options = { schema, [name]: true } as never;
			expect(() => alxia().plugin((app) => graphql(app, options))).toThrow(
				TypeError,
			);
			expect(() => alxia().plugin((app) => graphql(app, options))).toThrow(fix);
			expect(() => graphqlExecutor(options)).toThrow(
				`graphqlExecutor({ ${name} }): `,
			);
			expect(() => graphqlExecutor(options)).toThrow(fix);
		});
	}

	test('an option left undefined is not passed', () => {
		expect(() =>
			alxia().plugin((app) =>
				graphql(app, { schema, logging: undefined } as never),
			),
		).not.toThrow();
	});
});
