/**
 * `fieldRateLimit`: a limit that counts HTTP requests lets one request select
 * `signIn` hundreds of times under aliases. The plugin counts each selection
 * of the chosen fields, aliases and fragments included, and consumes that cost.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from 'graphql-yoga';
import { graphql } from '../graphql';
import {
	type FieldDecision,
	type FieldLimit,
	type FieldRateLimitOptions,
	fieldRateLimit,
	limitFromStore,
} from './index';

const schema = createSchema({
	typeDefs: /* GraphQL */ `
		type Query { ping: String }
		type Mutation { signIn(email: String): String, other: String, auth: Auth }
		type Auth { signIn(email: String): String }
		union Result = Red | Blue
		type Red { signIn(email: String): String }
		type Blue { signIn(email: String): String }
		extend type Query { pick: Result }
	`,
	resolvers: {
		Mutation: { signIn: () => 'token', other: () => 'x', auth: () => ({}) },
		Auth: { signIn: () => 'token' },
		Query: { ping: () => 'pong', pick: () => ({ __typename: 'Red' }) },
		Result: { __resolveType: () => 'Red' },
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

type Ctx = { request: Request };
const key = (ctx: Ctx) => ctx.request.headers.get('x-test-ip') ?? undefined;

function serve(
	options: FieldRateLimitOptions<Ctx>,
	extra: { plugins?: unknown[]; batching?: unknown; ip?: boolean } = {},
) {
	const app = graphql(
		extra.ip
			? alxia({ ip: (r) => r.headers.get('x-test-ip') ?? undefined })
			: alxia(),
		{
			schema,
			ide: false,
			logging: false,
			...(extra.batching ? { batching: extra.batching } : {}),
			plugins: [fieldRateLimit(options), ...(extra.plugins ?? [])],
		} as never,
	);
	return (
		body: unknown,
		ip = '203.0.113.7',
		accept = 'application/graphql-response+json',
	) =>
		app.request('/graphql', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept,
				'x-test-ip': ip,
			},
			body: JSON.stringify(typeof body === 'string' ? { query: body } : body),
		});
}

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

	test('@skip is not evaluated: a skipped selection still counts', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		await post('mutation { a: signIn @skip(if: true) b: signIn }');
		expect(calls[0]?.cost).toBe(2);
	});

	test('only the executed operation is counted', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		const answer = await post(
			{
				query:
					'mutation One { signIn(email: "a") } mutation Two { a: signIn b: signIn c: signIn }',
				operationName: 'One',
			},
			'a',
		);
		expect(answer.status).toBe(200);
		expect(calls).toEqual([{ key: 'signIn:a', cost: 1 }]);
	});

	test('several operations and no operationName: nothing runs, nothing is consumed', async () => {
		const { limit, calls } = counting(100);
		const post = serve({ fields: { signIn: limit }, key });
		const answer = await post(
			'mutation One { signIn } mutation Two { a: signIn b: signIn }',
		);
		expect(answer.status).toBe(400);
		expect(calls).toEqual([]);
	});

	test('past the limit: 429 RATE_LIMITED with retryAfter, nothing executed', async () => {
		const { limit } = counting(2, 2500);
		const post = serve({ fields: { signIn: limit }, key });
		const refused = await post('mutation { a: signIn b: signIn c: signIn }');
		expect(refused.status).toBe(429);
		expect(refused.headers.get('retry-after')).toBe('3');
		const body = (await refused.json()) as Answer;
		expect(body.data).toBeUndefined();
		expect(body.errors?.[0]?.extensions['code']).toBe('RATE_LIMITED');
		expect(body.errors?.[0]?.extensions['retryAfter']).toBe(3);
	});

	test('the code option names the refusal', async () => {
		const { limit } = counting(0);
		const post = serve({
			fields: { signIn: limit },
			key,
			code: 'TOO_MANY_ATTEMPTS',
		});
		const body = (await (await post('mutation { signIn }')).json()) as Answer;
		expect(body.errors?.[0]?.extensions['code']).toBe('TOO_MANY_ATTEMPTS');
	});

	test('Retry-After is at least 1 second, and a bad delay falls back to 1', async () => {
		for (const wait of [0, 200, Number.NaN]) {
			const post = serve({ fields: { signIn: counting(0, wait).limit }, key });
			const refused = await post('mutation { signIn }');
			expect(refused.status).toBe(429);
			expect(refused.headers.get('retry-after')).toBe('1');
		}
	});

	test('the 429 and its header hold under application/json too', async () => {
		const post = serve({ fields: { signIn: counting(0, 4000).limit }, key });
		const refused = await post('mutation { signIn }', 'x', 'application/json');
		expect(refused.headers.get('retry-after')).toBe('4');
		const body = (await refused.json()) as Answer;
		expect(body.errors?.[0]?.extensions['retryAfter']).toBe(4);
	});

	test('a refusal on a second field: the first stays charged', async () => {
		const a = counting(10);
		const b = counting(0);
		const post = serve({ fields: { signIn: a.limit, other: b.limit }, key });
		const refused = await post('mutation { signIn other }');
		expect(refused.status).toBe(429);
		expect(a.calls).toHaveLength(1);
		expect(b.calls).toHaveLength(1);
	});

	test('a document without the field consumes nothing', async () => {
		const { limit, calls } = counting(1);
		const post = serve({ fields: { signIn: limit }, key });
		const ok = await post('{ ping }');
		expect(ok.status).toBe(200);
		expect(calls).toEqual([]);
	});

	test('keys are per field and per client', async () => {
		const a = counting(10);
		const b = counting(10);
		const post = serve({ fields: { signIn: a.limit, other: b.limit }, key });
		await post('mutation { signIn other }', '198.51.100.1');
		expect(a.calls).toEqual([{ key: 'signIn:198.51.100.1', cost: 1 }]);
		expect(b.calls).toEqual([{ key: 'other:198.51.100.1', cost: 1 }]);
	});

	test('no key means not counted, and an async key is awaited', async () => {
		const a = counting(10);
		const none = serve({
			fields: { signIn: a.limit },
			key: () => undefined,
		});
		await none('mutation { signIn }');
		expect(a.calls).toEqual([]);
		const later = serve({
			fields: { signIn: a.limit },
			key: async () => 'late',
		});
		await later('mutation { signIn }');
		expect(a.calls).toEqual([{ key: 'signIn:late', cost: 1 }]);
	});

	test('the default key is the context ip', async () => {
		const { limit, calls } = counting(10);
		const post = serve({ fields: { signIn: limit } }, { ip: true });
		await post('mutation { signIn }', '203.0.113.9');
		expect(calls).toEqual([{ key: 'signIn:203.0.113.9', cost: 1 }]);
	});

	test('ipv6Prefix: two addresses of one /64 share a budget', async () => {
		const { limit, calls } = counting(10);
		const post = serve(
			{ fields: { signIn: limit }, ipv6Prefix: 64 },
			{ ip: true },
		);
		await post('mutation { signIn }', '2001:db8:1:2::1');
		await post('mutation { signIn }', '2001:db8:1:2:ffff::9');
		await post('mutation { signIn }', '2001:db8:1:3::1');
		expect(calls.map((c) => c.key)).toEqual([
			'signIn:2001:db8:1:2::/64',
			'signIn:2001:db8:1:2::/64',
			'signIn:2001:db8:1:3::/64',
		]);
	});

	test('a plugin after it that replaces execute does not drop the limit', async () => {
		const { limit, calls } = counting(1);
		const post = serve(
			{ fields: { signIn: limit }, key },
			{
				plugins: [
					{
						onExecute: ({
							executeFn,
							setExecuteFn,
						}: {
							executeFn: never;
							setExecuteFn: (fn: never) => void;
						}) => setExecuteFn(executeFn),
					},
				],
			},
		);
		const refused = await post('mutation { a: signIn b: signIn }');
		expect(refused.status).toBe(429);
		expect(calls).toHaveLength(1);
	});

	test('batching: a refused element is an error in a 200 array, no Retry-After', async () => {
		const { limit } = counting(1);
		const post = serve(
			{ fields: { signIn: limit }, key },
			{ batching: { limit: 5 } },
		);
		const answer = await post([
			{ query: 'mutation { signIn }' },
			{ query: 'mutation { signIn }' },
		]);
		expect(answer.status).toBe(200);
		expect(answer.headers.get('retry-after')).toBeNull();
		const body = (await answer.json()) as Answer[];
		expect(body[0]?.errors).toBeUndefined();
		expect(body[1]?.errors?.[0]?.extensions['code']).toBe('RATE_LIMITED');
	});

	describe('single', () => {
		test('a field selected more than once is refused, nothing consumed', async () => {
			const { limit, calls } = counting(100);
			const post = serve({ fields: { signIn: { limit, single: true } }, key });
			const refused = await post('mutation { a: signIn b: signIn }');
			expect(refused.status).toBe(400);
			const body = (await refused.json()) as Answer;
			expect(body.errors?.[0]?.extensions['code']).toBe('FIELD_SELECTED_ONCE');
			expect(calls).toEqual([]);
			const ok = await post('mutation { signIn }');
			expect(ok.status).toBe(200);
			expect(calls).toEqual([{ key: 'signIn:203.0.113.7', cost: 1 }]);
		});

		test('the same selection reached twice (a fragment) is one, and costs what it counts', async () => {
			const { limit, calls } = counting(100);
			const post = serve({ fields: { signIn: { limit, single: true } }, key });
			const ok = await post(
				'mutation { signIn ...F } fragment F on Mutation { signIn }',
			);
			expect(ok.status).toBe(200);
			expect(calls[0]?.cost).toBe(2);
		});

		test('the same field under two parents is two (a namespace)', async () => {
			const { limit, calls } = counting(100);
			const post = serve({ fields: { signIn: { limit, single: true } }, key });
			const refused = await post(
				'mutation { a: auth { signIn } b: auth { signIn } }',
			);
			expect(refused.status).toBe(400);
			expect(calls).toEqual([]);
			const viaFragment = await post(
				'mutation { a: auth { ...F } b: auth { ...F } } fragment F on Auth { signIn }',
			);
			expect(viaFragment.status).toBe(400);
			const once = await post('mutation { auth { signIn } auth { signIn } }');
			expect(once.status).toBe(200);
			expect(calls[0]?.cost).toBe(2);
		});

		test('alternatives on a union are counted by name: two arguments are two', async () => {
			const { limit } = counting(100);
			const post = serve({ fields: { signIn: { limit, single: true } }, key });
			const refused = await post(
				'{ pick { ... on Red { signIn(email: "a") } ... on Blue { signIn(email: "b") } } }',
			);
			expect(refused.status).toBe(400);
			const body = (await refused.json()) as Answer;
			expect(body.errors?.[0]?.extensions['code']).toBe('FIELD_SELECTED_ONCE');
		});
	});
});

describe('fan-out documents', () => {
	/** `{ a: auth { ...F0 } b: auth { ...F0 } }`, each Fi spreading Fi+1 under two keys. */
	function fanOut(depth: number, leaf = 'signIn') {
		const fragments = Array.from(
			{ length: depth },
			(_, i) =>
				`fragment F${i} on Auth { x${i}: self { ...F${i + 1} } z${i}: self { ...F${i + 1} } }`,
		);
		return `mutation { a: auth { ...F0 } b: auth { ...F0 } } ${fragments.join(' ')} fragment F${depth} on Auth { ${leaf} }`;
	}
	const fanSchema = createSchema({
		typeDefs:
			'type Query { ping: String } type Mutation { auth: Auth } type Auth { self: Auth, signIn: String }',
		resolvers: { Mutation: { auth: () => ({}) }, Auth: { self: () => ({}) } },
	});
	function app(single: boolean) {
		const { limit, calls } = counting(0);
		const a = graphql(alxia(), {
			schema: fanSchema,
			ide: false,
			logging: false,
			maxTokens: false,
			plugins: [
				fieldRateLimit({
					fields: { signIn: single ? { limit, single: true } : limit },
					key: () => 'k',
				}),
			],
		} as never);
		const post = (query: string) =>
			a.request('/graphql', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ query }),
			});
		return { post, calls };
	}

	test('single: refused, fast, whatever the fan-out', async () => {
		const { post, calls } = app(true);
		const started = performance.now();
		const refused = await post(fanOut(40));
		expect(performance.now() - started).toBeLessThan(500);
		expect(refused.status).toBe(400);
		const body = (await refused.json()) as Answer;
		expect(body.errors?.[0]?.extensions['code']).toBe('FIELD_SELECTED_ONCE');
		expect(calls).toEqual([]);
	});

	test('not single: counted in linear time (a fragment is walked once)', async () => {
		const { post, calls: seen } = app(false);
		const started = performance.now();
		// The count is 2^41 selections, a number and not a walk; the limit
		// (budget 0) refuses it, so Yoga never expands it.
		const refused = await post(fanOut(40));
		expect(performance.now() - started).toBeLessThan(500);
		expect(refused.status).toBe(429);
		expect(seen[0]?.cost).toBe(2 ** 41);
	});
});

describe('limitFromStore', () => {
	const allowed = { allowed: true, remaining: 0, resetAfter: 0, retryAfter: 0 };

	test('spends the cost on a store and stops at a refusal', async () => {
		const seen: string[] = [];
		let n = 0;
		const store = {
			consume: (k: string) => {
				seen.push(k);
				return n++ < 2
					? allowed
					: { ...allowed, allowed: false, retryAfter: 9000 };
			},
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

	test('the policy may come from the store, and must not differ from it', () => {
		const store = {
			consume: () => allowed,
			policy: { limit: 5, windowMs: 1000 },
		};
		expect(() => limitFromStore(store)).not.toThrow();
		expect(() =>
			limitFromStore(store, { limit: 5, windowMs: 1000 }),
		).not.toThrow();
		expect(() => limitFromStore(store, { limit: 6 })).toThrow(/differs/);
	});

	test('limit and windowMs are whole numbers of 1 or more', () => {
		const store = { consume: () => allowed };
		for (const bad of [0, -1, 1.5, Number.NaN, undefined]) {
			expect(() =>
				limitFromStore(store, { limit: bad as number, windowMs: 1000 }),
			).toThrow(/limit must be/);
		}
		expect(() => limitFromStore(store, { limit: 1 })).toThrow(/windowMs/);
		expect(() => limitFromStore(store)).toThrow(TypeError);
	});
});

describe('options', () => {
	test('a bad option is refused where it is declared', () => {
		const limit = counting(1).limit;
		expect(() => fieldRateLimit({ fields: {} })).toThrow(TypeError);
		expect(() => fieldRateLimit({ fields: { signIn: {} as never } })).toThrow(
			/signIn/,
		);
		expect(() => fieldRateLimit({ fields: { signIn: null as never } })).toThrow(
			/signIn/,
		);
		expect(() =>
			fieldRateLimit({ fields: { signIn: limit }, ipv6Prefix: 129 }),
		).toThrow(/0 to 128/);
		expect(() =>
			fieldRateLimit({ fields: { signIn: limit }, ipv6Prefix: 64, key }),
		).toThrow(/default key/);
		expect(() =>
			fieldRateLimit({ fields: { signIn: limit }, code: '' }),
		).toThrow(/code/);
	});

	test('types: a limit is a function-bearing object, key reads the context', () => {
		const limit = counting(1).limit;
		const never = () => {
			// @ts-expect-error a field maps to a limit, not a number
			fieldRateLimit({ fields: { signIn: 5 } });
			// @ts-expect-error ipv6Prefix is a number
			fieldRateLimit({ fields: { signIn: limit }, ipv6Prefix: '64' });
		};
		expect(never).toBeInstanceOf(Function);
		fieldRateLimit<Ctx>({ fields: { signIn: limit }, key });
	});
});

describe('ipv6Network copy', () => {
	test('is the same file as @alxia/rate-limit’s', async () => {
		const here = await Bun.file(
			new URL('./ipv6-network.ts', import.meta.url),
		).text();
		const there = await Bun.file(
			new URL('../../../rate-limit/src/ipv6-network.ts', import.meta.url),
		).text();
		expect(here).toBe(there);
	});
});
