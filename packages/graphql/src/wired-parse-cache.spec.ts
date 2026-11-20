/**
 * `parseCache`, this package's own name for the parse cache, reaches
 * graxia's `caches`: a repeated document is parsed once, `false` parses
 * every time, and `caches` says the same in graxia's words.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@alxia/core';
import { createSchema, type GraxiaPlugin } from '@graxia/core';
import { send } from '../test/body';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

/** How many documents the endpoint made of a query sent three times: a cache hit hands back the same one. */
async function parses(options: object): Promise<number> {
	const documents = new Set<unknown>();
	const counting: GraxiaPlugin = {
		name: 'counting',
		onParse: () => (done) => {
			documents.add(done.document);
		},
	};
	const app = graphql(alxia(), { schema, plugins: [counting], ...options });
	for (let n = 0; n < 3; n++) {
		await send(app, JSON.stringify({ query: '{ ping }' }));
	}
	return documents.size;
}

describe('parseCache', () => {
	test('by default, a repeated document is parsed once', async () => {
		expect(await parses({})).toBe(1);
	});

	test('its sizes are accepted, as before', async () => {
		expect(await parses({ parseCache: { max: 10, ttl: 60_000 } })).toBe(1);
	});

	test('false parses every time, as caches: false does', async () => {
		expect(await parses({ parseCache: false })).toBe(3);
		expect(await parses({ caches: false })).toBe(3);
	});
});
