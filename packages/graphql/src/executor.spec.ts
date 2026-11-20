import { describe, expect, expectTypeOf, test } from 'bun:test';
import { createSchema, type GraxiaPlugin } from '@softistx/graxia';
import { graphqlExecutor } from './executor';

interface Guard {
	readonly viewer: string | null;
}

const schema = createSchema<Guard & { signal: AbortSignal }>()({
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
			slow: (_, __, context) =>
				new Promise<string>((_resolve, reject) => {
					context.signal.addEventListener('abort', () =>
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
const counting: GraxiaPlugin = {
	name: 'counting',
	onExecute: () => {
		seen++;
	},
};

describe('graphqlExecutor', () => {
	const execute = graphqlExecutor({
		schema,
		plugins: [counting],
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
		const small = graphqlExecutor({ schema, maxTokens: 3 });
		const result = await small({ query: '{ me me me }' }, { viewer: null });
		expect(result.errors?.[0]?.message).toContain('tokens');
	});

	test('applies maxNesting as the route does', async () => {
		const flat = graphqlExecutor({ schema, maxNesting: 1 });
		const result = await flat({ query: '{ me { id } }' }, { viewer: null });
		expect(result.errors?.[0]?.message).toContain('nested');
	});

	test('dispose releases the instance: a later call rejects', async () => {
		const own = graphqlExecutor({ schema });
		expect(
			(await own({ query: '{ me }' }, { viewer: 'a' })).data,
		).toBeDefined();
		await own.dispose();
		await expect(own({ query: '{ me }' }, { viewer: 'a' })).rejects.toThrow();
	});

	test('refuses a subscription', async () => {
		const result = await execute(
			{ query: 'subscription { tick }' },
			{ viewer: null },
		);
		expect(result.errors?.[0]?.extensions?.['code']).toBe(
			'SUBSCRIPTION_NOT_SUPPORTED',
		);
		expect(result.errors?.[0]?.message).toBe(
			'Subscriptions are not supported over this transport (subscriptions.sse is false).',
		);
		expect(result.data).toBeUndefined();
	});

	test('resolves OPERATION_ABORTED when the signal aborts while it runs', async () => {
		const controller = new AbortController();
		const pending = execute(
			{ query: '{ slow }' },
			{ viewer: null },
			{ signal: controller.signal },
		);
		controller.abort();
		const result = await pending;
		expect(result.data).toBeUndefined();
		expect(result.errors?.[0]?.message).toBe('The operation was aborted.');
		expect(result.errors?.[0]?.extensions?.['code']).toBe('OPERATION_ABORTED');
	});

	test('resolves OPERATION_ABORTED for a signal aborted before the call', async () => {
		const result = await execute(
			{ query: '{ me }' },
			{ viewer: 'ada' },
			{ signal: AbortSignal.abort() },
		);
		expect(result.data).toBeUndefined();
		expect(result.errors?.[0]?.message).toBe('The operation was aborted.');
		expect(result.errors?.[0]?.extensions?.['code']).toBe('OPERATION_ABORTED');
	});

	test('answers errors as plain objects, not GraphQLError instances', async () => {
		const result = await execute({ query: '{ boom }' }, { viewer: null });
		const error = result.errors?.[0];
		expect(Object.getPrototypeOf(error)).toBe(Object.prototype);
	});

	test('types the context from the schema', () => {
		// @ts-expect-error viewer is required by the schema's context
		void execute({ query: '{ me }' }, {});
		// @ts-expect-error a route's option means nothing in process
		graphqlExecutor({ schema, ide: 'graphiql' });
	});
});
