import { describe, expect, expectTypeOf, test } from 'bun:test';
import { createSchema, type Plugin } from 'graphql-yoga';
import { graphqlExecutor } from './executor';

interface Guard {
	readonly viewer: string | null;
}

const schema = createSchema<Guard>({
	typeDefs: /* GraphQL */ `
		type Query {
			me: String
			boom: String
			slow: String
		}
		type Mutation { rename(name: String!): String! }
		type Subscription { tick: Int! }
	`,
	resolvers: {
		Query: {
			me: (_, __, context) => context.viewer,
			boom: () => {
				throw new Error('database password is hunter2');
			},
			slow: (_, __, context: { request: Request }) =>
				new Promise<string>((_resolve, reject) => {
					context.request.signal.addEventListener('abort', () =>
						reject(new Error('aborted')),
					);
				}),
		},
		Mutation: { rename: (_, args: { name: string }) => args.name },
		Subscription: {
			tick: {
				async *subscribe() {
					yield { tick: 1 };
				},
			},
		},
	},
});

let seen = 0;
const counting: Plugin = {
	onExecute: () => {
		seen++;
	},
};

describe('graphqlExecutor', () => {
	const execute = graphqlExecutor({
		schema,
		plugins: [counting],
		logging: false,
	});

	test('runs a query with the server context the caller gives', async () => {
		const result = await execute({ query: '{ me }' }, { viewer: 'ada' });
		expect(result).toEqual({ data: { me: 'ada' } });
		expectTypeOf(result.data).toEqualTypeOf<unknown>();
	});

	test('runs a mutation with variables and an operation name', async () => {
		const result = await execute(
			{
				query: 'query A { me } mutation B($n: String!) { rename(name: $n) }',
				operationName: 'B',
				variables: { n: 'grace' },
			},
			{ viewer: null },
		);
		expect(result).toEqual({ data: { rename: 'grace' } });
	});

	test('runs the options plugins', async () => {
		const before = seen;
		await execute({ query: '{ me }' }, { viewer: null });
		expect(seen).toBe(before + 1);
	});

	test('masks an unexpected error as the route does', async () => {
		const result = await execute({ query: '{ boom }' }, { viewer: null });
		expect(result.data).toEqual({ boom: null });
		expect(JSON.stringify(result.errors)).not.toContain('hunter2');
		expect(result.errors?.[0]?.message).toBe('Unexpected error.');
	});

	test('answers a syntax error as errors, not a throw', async () => {
		const result = await execute({ query: '{ me' }, { viewer: null });
		expect(result.data).toBeUndefined();
		expect(result.errors?.[0]?.message).toContain('Syntax Error');
	});

	test('applies maxTokens as the route does', async () => {
		const small = graphqlExecutor({ schema, maxTokens: 3, logging: false });
		const result = await small({ query: '{ me me me }' }, { viewer: null });
		expect(result.errors?.[0]?.message).toContain('tokens');
	});

	test('applies maxNesting as the route does', async () => {
		const flat = graphqlExecutor({ schema, maxNesting: 1, logging: false });
		const result = await flat({ query: '{ me { id } }' }, { viewer: null });
		expect(result.errors?.[0]?.message).toContain('nested');
	});

	test('refuses a subscription', async () => {
		const result = await execute(
			{ query: 'subscription { tick }' },
			{ viewer: null },
		);
		expect(result.errors?.[0]?.message).toContain('subscription');
		expect(result.data).toBeUndefined();
	});

	test('stops on the signal it is given', async () => {
		const controller = new AbortController();
		const pending = execute(
			{ query: '{ slow }' },
			{ viewer: null },
			{ signal: controller.signal },
		);
		controller.abort();
		await expect(pending).rejects.toThrow();
	});

	test('types the context from the schema', () => {
		// @ts-expect-error viewer is required by the schema's context
		void execute({ query: '{ me }' }, {});
		// @ts-expect-error a route's option means nothing in process
		graphqlExecutor({ schema, ide: 'graphiql' });
	});
});
