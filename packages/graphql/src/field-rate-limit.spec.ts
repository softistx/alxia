/**
 * `fieldRateLimit`: a limit that counts HTTP requests lets one request select
 * `signIn` hundreds of times under aliases. The plugin counts each selection
 * of the chosen fields, aliases and fragments included, and consumes that cost.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from 'graphql-yoga';
import {
	type FieldDecision,
	type FieldLimit,
	type FieldRateLimitOptions,
	fieldRateLimit,
	limitFromStore,
} from './field-rate-limit';
import { graphql } from './graphql';

const schema = createSchema({
	typeDefs: /* GraphQL */ `
		type Query { ping: String }
		type Mutation { signIn(email: String): String, other: String }
	`,
	resolvers: {
		Query: { ping: () => 'pong' },
		Mutation: { signIn: () => 'token', other: () => 'x' },
	},
});

/** A limit that records its calls and allows `budget` in all. */
function counting(budget: number, retryAfter = 1500) {
	const calls: { key: string; cost: number }[] = [];
	let left = budget;
	const limit: FieldLimit = {
		consume(key, cost): FieldDecision {
			calls.push({ key, cost });
			if (cost > left) return { allowed: false, retryAfter };
			left -= cost;
			return { allowed: true, retryAfter: 0 };
		},
	};
	return { limit, calls };
}

function serve(options: FieldRateLimitOptions<{ request: Request }>) {
	const app = graphql(alxia(), {
		schema,
		ide: false,
		logging: false,
		plugins: [fieldRateLimit(options)],
	} as never);
	return (query: string, ip = '203.0.113.7') =>
		app.request('/graphql', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/graphql-response+json',
				'x-test-ip': ip,
			},
			body: JSON.stringify({ query }),
		});
}

const key = (ctx: { request: Request }) =>
	ctx.request.headers.get('x-test-ip') ?? undefined;

interface Answer {
	data?: unknown;
	errors?: { message: string; extensions: Record<string, unknown> }[];
}

describe('fieldRateLimit', () => {
	test('regression: aliases of one field cost one each, not one per request', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		const ok = await post(
			'mutation { a: signIn(email: "a") b: signIn(email: "b") c: signIn(email: "c") }',
		);
		expect(ok.status).toBe(200);
		expect(calls).toEqual([{ key: 'signIn:203.0.113.7', cost: 3 }]);
	});

	test('fragment spreads and inline fragments are expanded', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		await post(`
			mutation { ...Two ... on Mutation { signIn(email: "z") } x: signIn(email: "x") }
			fragment Two on Mutation { a: signIn(email: "a") ...One }
			fragment One on Mutation { b: signIn(email: "b") }
		`);
		expect(calls[0]?.cost).toBe(4);
	});

	test('a fragment spread twice counts twice', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		await post(`
			mutation { a: other ...F ...F }
			fragment F on Mutation { signIn(email: "a") }
		`);
		expect(calls[0]?.cost).toBe(2);
	});

	test('only the executed operation is counted', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		const app = graphql(alxia(), {
			schema,
			ide: false,
			logging: false,
			plugins: [fieldRateLimit({ fields: { signIn: limit }, key })],
		} as never);
		const answer = await app.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'x-test-ip': 'a' },
			body: JSON.stringify({
				query:
					'mutation One { signIn(email: "a") } mutation Two { a: signIn b: signIn c: signIn }',
				operationName: 'One',
			}),
		});
		expect(answer.status).toBe(200);
		expect(calls).toEqual([{ key: 'signIn:a', cost: 1 }]);
		void post;
	});

	test('past the limit: 429 TOO_MANY_ATTEMPTS with retryAfter, nothing executed', async () => {
		const { limit } = counting(2, 2500);
		const post = serve({ fields: { signIn: limit }, key });
		const refused = await post('mutation { a: signIn b: signIn c: signIn }');
		expect(refused.status).toBe(429);
		expect(refused.headers.get('retry-after')).toBe('3');
		const body = (await refused.json()) as Answer;
		expect(body.data).toBeUndefined();
		expect(body.errors?.[0]?.extensions['code']).toBe('TOO_MANY_ATTEMPTS');
		expect(body.errors?.[0]?.extensions['retryAfter']).toBe(3);
	});

	test('a document without the field consumes nothing', async () => {
		const { limit, calls } = counting(1);
		const post = serve({ fields: { signIn: limit }, key });
		const ok = await post('{ ping }');
		expect(ok.status).toBe(200);
		expect(calls).toEqual([]);
	});

	test('keys are per field and per client; no key means not counted', async () => {
		const a = counting(10);
		const b = counting(10);
		const post = serve({ fields: { signIn: a.limit, other: b.limit }, key });
		await post('mutation { signIn other }', '198.51.100.1');
		expect(a.calls).toEqual([{ key: 'signIn:198.51.100.1', cost: 1 }]);
		expect(b.calls).toEqual([{ key: 'other:198.51.100.1', cost: 1 }]);
		const app = graphql(alxia(), {
			schema,
			ide: false,
			logging: false,
			plugins: [
				fieldRateLimit({ fields: { signIn: a.limit }, key: () => undefined }),
			],
		} as never);
		a.calls.length = 0;
		await app.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ query: 'mutation { signIn }' }),
		});
		expect(a.calls).toEqual([]);
	});

	test('single: a field selected more than once is refused, nothing consumed', async () => {
		const { limit, calls } = counting(100);
		const post = serve({
			fields: { signIn: { limit, single: true } },
			key,
		});
		const refused = await post('mutation { a: signIn b: signIn }');
		expect(refused.status).toBe(400);
		const body = (await refused.json()) as Answer;
		expect(body.errors?.[0]?.extensions['code']).toBe('FIELD_SELECTED_ONCE');
		expect(calls).toEqual([]);
		const ok = await post('mutation { signIn }');
		expect(ok.status).toBe(200);
		expect(calls).toEqual([{ key: 'signIn:203.0.113.7', cost: 1 }]);
	});

	test('limitFromStore spends the cost on a RateLimitStore and stops at a refusal', async () => {
		const seen: string[] = [];
		let n = 0;
		const store = {
			consume: (k: string) => {
				seen.push(k);
				return n++ < 2
					? { allowed: true, remaining: 0, resetAfter: 0, retryAfter: 0 }
					: {
							allowed: false,
							remaining: 0,
							resetAfter: 9000,
							retryAfter: 9000,
						};
			},
			reset: () => {},
		};
		const limit = limitFromStore(store, { limit: 2, windowMs: 60_000 });
		expect(await limit.consume('k', 2)).toEqual({
			allowed: true,
			retryAfter: 0,
		});
		expect(await limit.consume('k', 3)).toEqual({
			allowed: false,
			retryAfter: 9000,
		});
		expect(seen).toHaveLength(3);
	});

	test('a bad option is refused where it is declared', () => {
		expect(() => fieldRateLimit({ fields: {} })).toThrow(TypeError);
		expect(() => fieldRateLimit({ fields: { signIn: {} as never } })).toThrow(
			/signIn/,
		);
	});
});
