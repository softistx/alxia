/**
 * `maxTokens` and `maxNesting`, the options this package took from the earlier releases,
 * reach graxia's `limits.tokens` and `limits.nesting`: a document past each
 * is answered with `GRAPHQL_PARSE_FAILED` before it runs, one inside it runs.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { send } from '../test/body';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { ping: String, me: Me }
		type Me { name: String }
	`,
	resolvers: { Query: { ping: () => 'pong', me: () => ({ name: 'Ada' }) } },
});

/** What the endpoint answers, as `{ data }` or the first error's code and limit. */
async function run(options: object, query: string) {
	const response = await send(
		graphql(alxia(), { schema, ...options }),
		JSON.stringify({ query }),
	);
	const body = (await response.json()) as {
		data?: unknown;
		errors?: { extensions?: { code?: string; limit?: number } }[];
	};
	const error = body.errors?.[0]?.extensions;
	return error === undefined ? 'ran' : `${error.code} at ${error.limit}`;
}

describe('maxTokens', () => {
	const long = '{ a: ping b: ping c: ping d: ping }';

	test('a document past it is refused, one inside it runs', async () => {
		expect(await run({ maxTokens: 6 }, long)).toBe('GRAPHQL_PARSE_FAILED at 6');
		expect(await run({ maxTokens: 6 }, '{ ping }')).toBe('ran');
	});

	test('false turns the limit off, and limits.tokens says the same', async () => {
		const huge = `{ ${'ping '.repeat(16_000)}}`;
		expect(await run({}, huge)).toBe('GRAPHQL_PARSE_FAILED at 15000');
		expect(await run({ maxTokens: false }, huge)).not.toStartWith(
			'GRAPHQL_PARSE_FAILED',
		);
		expect(await run({ limits: { tokens: 6 } }, long)).toBe(
			'GRAPHQL_PARSE_FAILED at 6',
		);
	});
});

describe('maxNesting', () => {
	const nested = '{ me { name } }';

	test('a document nested past it is refused, one inside it runs', async () => {
		expect(await run({ maxNesting: 1 }, nested)).toBe(
			'GRAPHQL_PARSE_FAILED at 1',
		);
		expect(await run({ maxNesting: 2 }, nested)).toBe('ran');
	});

	test('false turns the limit off, and limits.nesting says the same', async () => {
		const deep = `{ ping(a: ${'['.repeat(1_100)}${']'.repeat(1_100)}) }`;
		expect(await run({}, deep)).toBe('GRAPHQL_PARSE_FAILED at 1000');
		expect(await run({ maxNesting: false }, deep)).not.toStartWith(
			'GRAPHQL_PARSE_FAILED',
		);
		expect(await run({ limits: { nesting: 1 } }, nested)).toBe(
			'GRAPHQL_PARSE_FAILED at 1',
		);
	});
});

describe('a bad graxia option', () => {
	test('throws before any route is declared: no GET answers', async () => {
		const app = alxia();
		expect(() => graphql(app, { schema, shutdownTimeout: -1 })).toThrow();
		expect((await app.request('/graphql')).status).toBe(404);
	});
});
