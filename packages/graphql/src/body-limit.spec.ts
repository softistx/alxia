import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from '@graxia/core';
import { chunked, send } from '../test/body';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { echo(text: String): String, ping: String }
	`,
	resolvers: {
		Query: {
			echo: (_, args: { text?: string }) => args.text ?? '',
			ping: () => 'pong',
		},
	},
});

const LIMIT = 1024;
const serve = (errors?: 'problem') =>
	graphql(alxia(errors === undefined ? {} : { errors }).bodyLimit(LIMIT), {
		schema,
		batching: { limit: 10 },
	});
const app = serve();

const query = (text: string) =>
	JSON.stringify({ query: `{ echo(text: "${text}") }` });
describe("graphql(), a body past core's bodyLimit", () => {
	test("a Content-Length past the limit is core's 413", async () => {
		const response = await send(app, query('x'.repeat(2 * LIMIT)));
		expect(response.status).toBe(413);
		expect(await response.json()).toEqual({
			error: 'content_too_large',
			limit: LIMIT,
		});
	});

	test.todo('a chunked body, with no Content-Length, is a 413 too (#868)', async () => {
		const response = await send(
			app,
			chunked('{"query":"{ ping }"}', 8 * LIMIT),
		);
		expect(response.status).toBe(413);
		expect(await response.text()).not.toContain('originalError');
	});

	test('errors: problem answers application/problem+json', async () => {
		const response = await send(serve('problem'), query('x'.repeat(2 * LIMIT)));
		expect(response.status).toBe(413);
		expect(response.headers.get('content-type')).toContain(
			'application/problem+json',
		);
		const problem = (await response.json()) as {
			status: number;
			limit: number;
		};
		expect(problem.status).toBe(413);
		expect(problem.limit).toBe(LIMIT);
	});

	test('a batch past the limit is a 413', async () => {
		const one = { query: `{ echo(text: "${'x'.repeat(200)}") }` };
		const response = await send(app, JSON.stringify(Array(10).fill(one)));
		expect(response.status).toBe(413);
	});

	test('a body under the limit runs, a batch included', async () => {
		const ok = await send(app, query('hi'));
		expect(ok.status).toBe(200);
		expect(await ok.json()).toEqual({ data: { echo: 'hi' } });
		const batch = await send(
			app,
			'[{"query":"{ ping }"},{"query":"{ ping }"}]',
		);
		expect(batch.status).toBe(200);
		expect(await batch.json()).toEqual([
			{ data: { ping: 'pong' } },
			{ data: { ping: 'pong' } },
		]);
	});

	test('a GET is not affected', async () => {
		const response = await app.request('/graphql?query=%7Bping%7D', {
			headers: { 'x-graphql-csrf': '1' },
		});
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ data: { ping: 'pong' } });
	});
});

describe('graphql(), a request the engine cannot parse', () => {
	test('a body that is not JSON is its 400, with no originalError', async () => {
		const response = await send(app, '{"query": ');
		expect(response.status).toBe(400);
		const text = await response.text();
		expect(text).toContain('The request body is not valid JSON.');
		expect(text).not.toContain('originalError');
	});

	test('a client asking for graphql-response+json gets none either', async () => {
		const response = await app.request('/graphql', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/graphql-response+json',
			},
			body: '{"query": ',
		});
		expect(response.status).toBe(400);
		expect(await response.text()).not.toContain('originalError');
	});

	test('variables that are not JSON, in a GET, leak none either', async () => {
		const response = await app.request(
			'/graphql?query=%7Bping%7D&variables=%7Bnope',
		);
		expect(response.ok).toBe(false);
		const text = await response.text();
		expect(text).not.toContain('originalError');
		expect(text).not.toContain('Parse error');
	});
});

/** A plugin whose `onResponse` marks every answer uncacheable. */
const noStore = {
	name: 'no-store',
	onResponse: ({ response }: { response: Response }) => {
		response.headers.set('cache-control', 'no-store');
	},
};

describe('graphql(), the headers of a 413', () => {
	const marked = (errors?: 'problem') =>
		graphql(alxia(errors === undefined ? {} : { errors }).bodyLimit(LIMIT), {
			schema,
			plugins: [noStore],
		});

	test("a Content-Length past the limit is refused by core before the engine: none of the plugins' headers", async () => {
		const response = await send(marked(), query('x'.repeat(2 * LIMIT)));
		expect(response.status).toBe(413);
		expect(response.headers.get('cache-control')).toBeNull();
		expect(await response.json()).toEqual({
			error: 'content_too_large',
			limit: LIMIT,
		});
	});

	test.todo('keep it on a chunked body too (#868)', async () => {
		const response = await send(
			marked(),
			chunked('{"query":"{ ping }"}', 8 * LIMIT),
		);
		expect(response.status).toBe(413);
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	test.todo("the body and content-type stay core's, problem+json included, on a chunked body (#868)", async () => {
		const response = await send(
			marked('problem'),
			chunked('{"query":"{ ping }"}', 8 * LIMIT),
		);
		expect(response.status).toBe(413);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.get('content-type')).toContain(
			'application/problem+json',
		);
	});

	test.todo.each(['application/x-www-form-urlencoded', 'application/graphql'])(
		"%s past the limit is core's 413 (#868)",
		async (type) => {
			const target = graphql(alxia().bodyLimit(LIMIT), {
				schema,
				plugins: [noStore],
			});
			const response = await target.request('/graphql', {
				method: 'POST',
				headers: { 'content-type': type },
				body: `query=${'x'.repeat(4 * LIMIT)}`,
				duplex: 'half',
			} as RequestInit);
			expect(response.status).toBe(413);
			expect(response.headers.get('cache-control')).toBe('no-store');
			expect(await response.json()).toEqual({
				error: 'content_too_large',
				limit: LIMIT,
			});
		},
	);

	test.todo("a chunked form body is core's 413 too (#868)", async () => {
		const target = graphql(alxia().bodyLimit(LIMIT), {
			schema,
		});
		const response = await target.request('/graphql', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: chunked('query=', 8 * LIMIT),
			duplex: 'half',
		} as RequestInit);
		expect(response.status).toBe(413);
	});
});

describe('graphql(), the bodyLimit option', () => {
	const MIB = 1_048_576;
	const blank = (bytes: number) =>
		JSON.stringify({ query: `{ ping }${' '.repeat(bytes)}` });

	test('no bodyLimit() and no option: 1 MiB, one byte more is a 413', async () => {
		const target = graphql(alxia(), { schema });
		const over = blank(MIB);
		expect(new TextEncoder().encode(over).length).toBeGreaterThan(MIB);
		const refused = await send(target, over);
		expect(refused.status).toBe(413);
		expect(await refused.json()).toEqual({
			error: 'content_too_large',
			limit: MIB,
		});
		expect((await send(target, blank(1024))).status).toBe(200);
	});

	test.todo('a bodyLimit() declared before graphql() is kept, not overridden (#868)', async () => {
		const small = graphql(alxia().bodyLimit(LIMIT), {
			schema,
		});
		expect((await send(small, blank(2 * LIMIT))).status).toBe(413);
		const large = graphql(alxia().bodyLimit(4 * MIB), {
			schema,
		});
		expect((await send(large, blank(2 * MIB))).status).toBe(200);
	});

	test('the option wins over an earlier bodyLimit()', async () => {
		const target = graphql(alxia().bodyLimit(4 * MIB), {
			schema,
			bodyLimit: LIMIT,
		});
		const refused = await send(target, blank(2 * LIMIT));
		expect(refused.status).toBe(413);
		expect(await refused.json()).toEqual({
			error: 'content_too_large',
			limit: LIMIT,
		});
	});

	test('the option raises the default for uploads', async () => {
		const target = graphql(alxia(), {
			schema,
			bodyLimit: 4 * MIB,
		});
		expect((await send(target, blank(2 * MIB))).status).toBe(200);
	});

	test("an invalid option throws at declaration, in core's words", () => {
		for (const bad of [-1, 1.5, Number.NaN]) {
			expect(() => graphql(alxia(), { schema, bodyLimit: bad })).toThrow(
				/limits\.bodyBytes must be a positive integer/,
			);
		}
	});

	test.todo("a plugin app under a prefix keeps its own limit, not the outer app's (#868)", async () => {
		const post = (target: { request: typeof app.request }, body: string) =>
			target.request('/api/graphql', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body,
			});
		const inner = graphql(alxia().bodyLimit(LIMIT), {
			schema,
		});
		const outer = alxia({ prefix: '/api' })
			.bodyLimit(4 * MIB)
			.plugin(inner);
		expect((await post(outer, blank(2 * LIMIT))).status).toBe(413);
		const bare = graphql(alxia(), { schema });
		const mounted = alxia({ prefix: '/api' }).bodyLimit(LIMIT).plugin(bare);
		expect((await post(mounted, blank(2 * LIMIT))).status).toBe(200);
	});

	test('a bodyLimit() declared after graphql() does not apply to it', async () => {
		const target = graphql(alxia(), { schema }).bodyLimit(LIMIT);
		expect((await send(target, blank(2 * LIMIT))).status).toBe(200);
	});
});

describe('graphql(), Vary and cookies on a counted 413 (a chunked body)', () => {
	test.todo('a Vary the app set and one a plugin set are both kept (#868)', async () => {
		const target = graphql(
			alxia()
				.bodyLimit(LIMIT)
				.use(async ({ set }, next) => {
					set.headers.set('vary', 'Accept-Language');
					return next();
				}),
			{
				schema,
				plugins: [
					{
						name: 'headers',
						onResponse: ({ response }: { response: Response }) => {
							response.headers.set('vary', 'Origin');
						},
					},
				],
			},
		);
		const response = await send(
			target,
			chunked('{"query":"{ ping }"}', 8 * LIMIT),
		);
		expect(response.status).toBe(413);
		const names = (response.headers.get('vary') ?? '')
			.split(',')
			.map((name) => name.trim());
		expect(names).toContain('Accept-Language');
		expect(names).toContain('Origin');
	});

	test.todo("a plugin's set-cookie is appended, not lost (#868)", async () => {
		const target = graphql(
			alxia()
				.bodyLimit(LIMIT)
				.use(async ({ set }, next) => {
					set.headers.append('set-cookie', 'app=1; Path=/');
					return next();
				}),
			{
				schema,
				plugins: [
					{
						name: 'headers',
						onResponse: ({ response }: { response: Response }) => {
							response.headers.append('set-cookie', 'yoga=2; Path=/');
						},
					},
				],
			},
		);
		const response = await send(
			target,
			chunked('{"query":"{ ping }"}', 8 * LIMIT),
		);
		expect(response.status).toBe(413);
		const cookies = response.headers.getSetCookie();
		expect(cookies).toContain('app=1; Path=/');
		expect(cookies).toContain('yoga=2; Path=/');
	});
});
