/**
 * `csrf` reaches graxia, whose default is on: a GET carries one of its
 * headers, `csrf: false` lifts it, and `csrf: { sameOrigin }` is what
 * `sameOrigin()` was.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

const get = (options: object, headers: Record<string, string> = {}) =>
	graphql(alxia(), { schema, ...options }).request(
		'/graphql?query=%7Bping%7D',
		{
			headers,
		},
	) as Promise<Response>;

describe('csrf', () => {
	test('on by default: a GET with no header is refused, with one it runs', async () => {
		const refused = await get({});
		expect(refused.status).toBe(403);
		expect(JSON.stringify(await refused.json())).toContain(
			'CSRF_HEADER_REQUIRED',
		);
		expect((await get({}, { 'x-graphql-csrf': '1' })).status).toBe(200);
	});

	test('false lifts the check', async () => {
		expect((await get({ csrf: false })).status).toBe(200);
	});

	test('{ sameOrigin: true } refuses another site, and lets the same one in', async () => {
		const options = { csrf: { requireHeader: false, sameOrigin: true } };
		const foreign = await get(options, { origin: 'https://evil.example' });
		expect(foreign.status).toBe(403);
		const own = await get(options, {
			origin: new URL('http://localhost').origin,
		});
		expect(own.status).toBe(200);
	});
});
