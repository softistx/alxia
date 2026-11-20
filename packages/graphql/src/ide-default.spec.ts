/**
 * The default IDE follows the serving app's dev flag, `alxia({ dev })` else
 * `NODE_ENV=development`, per request: an unset or other `NODE_ENV` serves no
 * page, and `graphiql: false` adds no GraphiQL plugin whatever the flag.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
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

const page = async (options: object, dev?: boolean) => {
	const response = await alxia(dev === undefined ? {} : { dev })
		.plugin((app) => graphql(app, { schema, ...options }))
		.request('/graphql', html);
	return await response.text();
};

describe('the default IDE', () => {
	test('NODE_ENV unset, production or test: no page', async () => {
		delete Bun.env.NODE_ENV;
		expect(await page({})).not.toContain('GraphiQL');
		for (const env of ['production', 'test']) {
			Bun.env.NODE_ENV = env;
			expect(await page({})).not.toContain('GraphiQL');
		}
	});

	test('NODE_ENV=development: GraphiQL', async () => {
		Bun.env.NODE_ENV = 'development';
		expect(await page({})).toContain('GraphiQL');
	});

	test('alxia({ dev }) wins over NODE_ENV, both ways', async () => {
		Bun.env.NODE_ENV = 'development';
		expect(await page({}, false)).not.toContain('GraphiQL');
		Bun.env.NODE_ENV = 'production';
		expect(await page({}, true)).toContain('GraphiQL');
	});

	test("ide: 'graphiql' serves it whatever the flag", async () => {
		delete Bun.env.NODE_ENV;
		expect(await page({ ide: 'graphiql' }, false)).toContain('GraphiQL');
	});

	test('graphiql: false adds no plugin, even in dev', async () => {
		expect(await page({ graphiql: false }, true)).not.toContain('GraphiQL');
	});

	test('the flag is read for each request, not once', async () => {
		const app = alxia({ dev: true }).plugin((app) => graphql(app, { schema }));
		for (let i = 0; i < 3; i++) {
			expect(await (await app.request('/graphql', html)).text()).toContain(
				'GraphiQL',
			);
		}
	});
});
