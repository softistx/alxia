/** What a plugin's `onContext` adds reaches the schema's context check. */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema, definePlugin } from '@softistx/graxia';
import { graphql } from './graphql';

interface Needs {
	tenant: string;
}

const schema = createSchema<Needs>()({
	typeDefs: 'type Query { tenant: String }',
	resolvers: { Query: { tenant: (_parent, _args, ctx) => ctx.tenant } },
});

const tenant = definePlugin({
	name: 'tenant',
	onContext: () => ({ tenant: 'acme' }),
});

describe('plugin context', () => {
	test('a plugin that adds what the schema reads satisfies the check', async () => {
		const app = alxia().plugin((a) =>
			graphql(a, { schema, plugins: [tenant] }),
		);
		const response = await app.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ query: '{ tenant }' }),
		});
		expect(await response.json()).toEqual({ data: { tenant: 'acme' } });
	});

	test('without that plugin it is a compile error', () => {
		const _never = () =>
			alxia().plugin((app) =>
				// @ts-expect-error: nothing adds `tenant`
				graphql(app, { schema }),
			);
		const _other = () =>
			alxia().plugin((app) =>
				graphql(app, {
					// @ts-expect-error: a plugin that adds something else does not
					schema,
					plugins: [definePlugin({ name: 'o', onContext: () => ({ o: 1 }) })],
				}),
			);
		expect(_never).toBeFunction();
		expect(_other).toBeFunction();
	});
});
