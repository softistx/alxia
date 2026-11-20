/**
 * `parseCache`, this package's own name for the parse cache, reaches
 * graxia's `caches`: a repeated document is parsed once, `false` parses
 * every time, and `caches` says the same in graxia's words.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema, type GraxiaPlugin } from '@softistx/graxia';
import { send } from '../test/body';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

/** How many documents the endpoint made of a query sent three times: a cache hit hands back the same one. */
async function parses(
	options: object,
	queries: readonly string[] = ['{ ping }', '{ ping }', '{ ping }'],
	pauseMs = 0,
): Promise<number> {
	const documents = new Set<unknown>();
	const counting: GraxiaPlugin = {
		name: 'counting',
		onParse: () => (done) => {
			documents.add(done.document);
		},
	};
	const app = graphql(alxia(), { schema, plugins: [counting], ...options });
	for (const query of queries) {
		await send(app, JSON.stringify({ query }));
		if (pauseMs > 0) await Bun.sleep(pauseMs);
	}
	return documents.size;
}

describe('parseCache', () => {
	test('by default, a repeated document is parsed once', async () => {
		expect(await parses({})).toBe(1);
	});

	test('max bounds the documents kept: past it, the oldest is parsed again', async () => {
		const alternating = [
			'{ ping }',
			'{ __typename }',
			'{ ping }',
			'{ __typename }',
		];
		expect(await parses({}, alternating)).toBe(2);
		expect(await parses({ parseCache: { max: 1 } }, alternating)).toBe(4);
	});

	test('ttl, in milliseconds, expires a document: it is parsed again', async () => {
		const twice = ['{ ping }', '{ ping }'];
		expect(await parses({ parseCache: { ttl: 60_000 } }, twice, 10)).toBe(1);
		expect(await parses({ parseCache: { ttl: 1 } }, twice, 25)).toBe(2);
	});

	test('false parses every time, as caches: false does', async () => {
		expect(await parses({ parseCache: false })).toBe(3);
		expect(await parses({ caches: false })).toBe(3);
	});
});
