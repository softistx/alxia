/**
 * graxia 0.10: `extensions.http` of an error sets the response, as under
 * Yoga; `errorHttp: false` turns it off.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema, exposedError } from '@softistx/graxia';
import { type GraphQLOptions, graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { taken: String }',
	resolvers: {
		Query: {
			taken: () => {
				throw exposedError('CONFLICT', 'Email taken.', {
					extensions: { http: { status: 409, headers: { 'x-reason': 'dup' } } },
				});
			},
		},
	},
});

const ask = (options: Partial<GraphQLOptions<object, '/graphql'>>) =>
	graphql(alxia(), { schema, csrf: false, ...options }).request(
		'/graphql?query=%7Btaken%7D',
		{ headers: { accept: 'application/json' } },
	) as Promise<Response>;

describe('errors set the HTTP response', () => {
	test('status and headers apply by default', async () => {
		const res = await ask({});
		expect(res.status).toBe(409);
		expect(res.headers.get('x-reason')).toBe('dup');
	});

	test('errorHttp: false turns it off', async () => {
		const res = await ask({ errorHttp: false });
		expect(res.status).toBe(200);
		expect(res.headers.get('x-reason')).toBeNull();
	});
});
