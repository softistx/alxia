/** What `graphql()` hands graxia: the telemetry default under a user's object, the parse cache's byte budget. */
import { describe, expect, test } from 'bun:test';
import { createSchema } from '@softistx/graxia';
import { graxiaOptions } from './options';

const schema = createSchema()({
	typeDefs: 'type Query { hello: String }',
	resolvers: { Query: { hello: () => 'world' } },
});

const wired = (options: object) =>
	graxiaOptions({ schema, ...options }, { ws: false });

describe('telemetry', () => {
	test('graxia makes no operation span by default', () => {
		expect(wired({}).telemetry).toEqual({ operationSpans: false });
	});

	test('an object that sets only resolverSpans keeps the default', () => {
		expect(wired({ telemetry: { resolverSpans: true } }).telemetry).toEqual({
			operationSpans: false,
			resolverSpans: true,
		});
	});

	test('an explicit operationSpans wins', () => {
		expect(wired({ telemetry: { operationSpans: true } }).telemetry).toEqual({
			operationSpans: true,
		});
	});

	test('false turns every span off', () => {
		expect(wired({ telemetry: false }).telemetry).toBe(false);
	});
});

describe('parseCache', () => {
	test('maps max, ttl and maxBytes onto caches.parse', () => {
		expect(
			wired({ parseCache: { max: 10, ttl: 500, maxBytes: 4096 } }).caches,
		).toEqual({ parse: { maxBytes: 4096, max: 10, ttlMs: 500 } });
	});

	test('false is caches: false', () => {
		expect(wired({ parseCache: false }).caches).toBe(false);
	});
});
