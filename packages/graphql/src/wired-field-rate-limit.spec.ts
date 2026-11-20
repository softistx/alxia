/**
 * `fieldRateLimit` and `limitFromStore` are graxia's, re-exported under
 * this package's names: the same functions, and the plugin limits a field
 * through the endpoint.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import * as graxia from '@softistx/graxia';
import { createSchema, memoryFieldLimit } from '@softistx/graxia';
import { send } from '../test/body';
import { fieldRateLimit, graphql, limitFromStore } from './index';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

describe('fieldRateLimit', () => {
	test('is the function graxia exports', () => {
		expect(fieldRateLimit).toBe(graxia.fieldRateLimit);
		expect(limitFromStore).toBe(graxia.limitFromStore);
	});

	test('limits a field of the endpoint: the second selection is a 429', async () => {
		const app = graphql(alxia(), {
			schema,
			plugins: [
				fieldRateLimit({
					fields: { ping: memoryFieldLimit({ limit: 1, windowMs: 60_000 }) },
					key: () => 'client',
				}),
			],
		});
		const ping = () => send(app, JSON.stringify({ query: '{ ping }' }));
		expect((await ping()).status).toBe(200);
		const limited = await ping();
		expect(limited.status).toBe(429);
		expect(JSON.stringify(await limited.json())).toContain('RATE_LIMITED');
	});
});
