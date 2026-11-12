/**
 * `sameOrigin`: a cookie is sent by the browser to any origin that asks, so a
 * foreign page could post to the endpoint. The plugin answers a foreign
 * `Origin` (and a non-JSON `POST`) before anything is parsed.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema } from 'graphql-yoga';
import { graphql } from '../graphql';
import { sameOrigin } from './same-origin';

const schema = createSchema({
	typeDefs: /* GraphQL */ 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

const post = (
	options: Parameters<typeof sameOrigin>[0],
	headers: Record<string, string>,
) => {
	const app = graphql(alxia(), {
		schema,
		ide: false,
		plugins: [sameOrigin(options)],
	});
	return app.request('http://api.example.com/graphql', {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body: JSON.stringify({ query: '{ ping }' }),
	}) as Promise<Response>;
};

describe('sameOrigin', () => {
	test("the endpoint's own origin passes", async () => {
		const res = await post(undefined, { origin: 'https://api.example.com' });
		expect(res.status).toBe(200);
	});

	test('a request with no Origin passes', async () => {
		expect((await post(undefined, {})).status).toBe(200);
	});

	test('a foreign Origin is refused 403 with no CORS header', async () => {
		const res = await post(undefined, { origin: 'https://other.example' });
		expect(res.status).toBe(403);
		expect(res.headers.get('access-control-allow-origin')).toBeNull();
		expect(res.headers.get('cache-control')).toBe('no-store');
		expect(await res.json()).toEqual({
			errors: [
				{
					message: 'Cross-origin requests are not allowed',
					extensions: { code: 'FORBIDDEN' },
				},
			],
		});
	});

	test('Origin: null and an unparsable Origin are refused', async () => {
		expect((await post(undefined, { origin: 'null' })).status).toBe(403);
		expect((await post(undefined, { origin: '%%%' })).status).toBe(403);
	});

	test('a form-encoded POST is refused, unless json is false', async () => {
		const form = { 'content-type': 'application/x-www-form-urlencoded' };
		expect((await post(undefined, form)).status).toBe(403);
		const app = graphql(alxia(), {
			schema,
			ide: false,
			plugins: [sameOrigin({ json: false })],
		});
		const res = (await app.request('http://api.example.com/graphql', {
			method: 'POST',
			headers: form,
			body: 'query=%7B+ping+%7D',
		})) as Response;
		expect(res.status).toBe(200);
	});

	test('allow admits an origin or a host', async () => {
		const options = {
			allow: ['https://app.example.com', 'edge.example.com:8443'],
		};
		expect(
			(await post(options, { origin: 'https://app.example.com' })).status,
		).toBe(200);
		expect(
			(await post(options, { origin: 'https://edge.example.com:8443' })).status,
		).toBe(200);
		expect(
			(await post(options, { origin: 'https://other.example' })).status,
		).toBe(403);
	});

	test('a bare host in allow is matched without case', async () => {
		const res = await post(
			{ allow: ['APP.Example.com'] },
			{ origin: 'https://app.example.com' },
		);
		expect(res.status).toBe(200);
	});

	test('refuse chooses the answer', async () => {
		const res = await post(
			{ refuse: () => new Response('nope', { status: 404 }) },
			{ origin: 'https://other.example' },
		);
		expect(res.status).toBe(404);
		expect(await res.text()).toBe('nope');
	});

	test('an allow entry that is neither an origin nor a host throws', () => {
		expect(() => sameOrigin({ allow: [''] })).toThrow(TypeError);
		expect(() => sameOrigin({ allow: ['http://'] })).toThrow(TypeError);
	});
});
