/** `batching` reaches graxia: off by default, on with `true`, capped by `{ limit }`. */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { send } from '../test/body';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

const batch = (size: number) =>
	JSON.stringify(Array.from({ length: size }, () => ({ query: '{ ping }' })));

describe('batching', () => {
	test('off by default: an array body is refused', async () => {
		const response = await send(graphql(alxia(), { schema }), batch(2));
		expect(response.status).toBe(400);
	});

	test('on with true: each entry answered, in order', async () => {
		const response = await send(
			graphql(alxia(), { schema, batching: true }),
			batch(2),
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual([
			{ data: { ping: 'pong' } },
			{ data: { ping: 'pong' } },
		]);
	});

	test('{ limit } refuses a batch past it', async () => {
		const app = graphql(alxia(), { schema, batching: { limit: 2 } });
		expect((await send(app, batch(2))).status).toBe(200);
		expect((await send(app, batch(3))).status).toBe(400);
	});
});
