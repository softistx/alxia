/**
 * Until the dev flag reaches graxia (#866), the default IDE follows
 * `NODE_ENV=development` alone: an unset or other `NODE_ENV` serves no page,
 * and `graphiql: false` adds no GraphiQL plugin whatever the environment.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from '@graxia/core';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { hello: String }',
	resolvers: { Query: { hello: () => 'world' } },
});
const html = { headers: { accept: 'text/html' } };
const original = Bun.env.NODE_ENV;

afterEach(() => {
	if (original === undefined) delete Bun.env.NODE_ENV;
	else Bun.env.NODE_ENV = original;
});

const page = async (options: object) => {
	const response = await alxia()
		.plugin((app) => graphql(app, { schema, ...options }))
		.request('/graphql', html);
	return { status: response.status, text: await response.text() };
};

describe('the default IDE', () => {
	test('NODE_ENV unset: no page', async () => {
		delete Bun.env.NODE_ENV;
		expect((await page({})).text).not.toContain('GraphiQL');
	});

	test('NODE_ENV=production or test: no page', async () => {
		for (const env of ['production', 'test']) {
			Bun.env.NODE_ENV = env;
			expect((await page({})).text).not.toContain('GraphiQL');
		}
	});

	test('NODE_ENV=development: GraphiQL', async () => {
		Bun.env.NODE_ENV = 'development';
		expect((await page({})).text).toContain('GraphiQL');
	});

	test("ide: 'graphiql' serves it whatever NODE_ENV", async () => {
		delete Bun.env.NODE_ENV;
		expect((await page({ ide: 'graphiql' })).text).toContain('GraphiQL');
	});

	test('graphiql: false adds no plugin, even in development', async () => {
		Bun.env.NODE_ENV = 'development';
		expect((await page({ graphiql: false })).text).not.toContain('GraphiQL');
	});
});
