/**
 * An operation under `@defer` and `@stream` over a socket ends when its
 * incremental response finishes (its last chunk, `hasNext: false`) or when its
 * client leaves, with `errors` when a deferred fragment or a streamed item
 * failed, and once.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import { alxia, type OperationOutcome, onOperation } from '@softistx/alxia';
import { createSchema, definePlugin } from '@softistx/graxia';
import { createClient } from '../test/ws-client';
import { graphql } from './graphql';

const events: string[] = [];

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query { user: User, letters: [String!]!, stuck: [String!]! }
		type User { name: String!, slow: String, broken: String, hang: String }
	`,
	resolvers: {
		Query: {
			user: () => ({}),
			stuck: () => {
				let first = true;
				return {
					[Symbol.asyncIterator]() {
						return this;
					},
					next() {
						if (first) {
							first = false;
							return Promise.resolve({ done: false, value: 'a' });
						}
						// The second item never comes.
						return new Promise<IteratorResult<string>>(() => {});
					},
					return() {
						events.push('stuck-returned');
						return Promise.resolve({ done: true, value: undefined });
					},
				};
			},
			letters: () => ({
				async *[Symbol.asyncIterator]() {
					for (const letter of ['a', 'b', 'c']) {
						await Bun.sleep(30);
						events.push(`item:${letter}`);
						yield letter;
					}
					events.push('items-done');
				},
			}),
		},
		User: {
			name: () => 'ada',
			slow: async () => {
				await Bun.sleep(60);
				events.push('slow-resolved');
				return 'late';
			},
			hang: () => new Promise<string>(() => {}),
			broken: async () => {
				await Bun.sleep(60);
				events.push('broken-resolved');
				throw new Error('deferred boom');
			},
		},
	},
});

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
	await stop?.();
	stop = undefined;
	events.length = 0;
});

function serve(options: Record<string, unknown> = {}) {
	const ends: OperationOutcome[] = [];
	const app = alxia()
		.use(async (ctx, next) => {
			onOperation(ctx, () => (outcome) => {
				ends.push(outcome);
				events.push(`end:${outcome}`);
			});
			return next();
		})
		.plugin((app) => graphql(app, { schema, ws: true, ...options } as never));
	const server = app.listen({ port: 0, signals: false });
	stop = () => app.stop(true);
	const url = new URL('/graphql', server.url);
	url.protocol = 'ws:';
	const client = createClient({
		url: url.href,
		webSocketImpl: WebSocket,
		retryAttempts: 0,
		lazy: false,
	});
	return { client, ends };
}

const finished = (client: ReturnType<typeof serve>['client'], query: string) =>
	new Promise<void>((resolve) =>
		client.subscribe(
			{ query },
			{ next: () => {}, error: () => resolve(), complete: () => resolve() },
		),
	);

describe('an operation under @defer and @stream', () => {
	test('a deferred fragment that throws ends with errors, after the last chunk', async () => {
		const { client, ends } = serve();
		await finished(client, '{ user { name ... @defer { broken } } }');
		await Bun.sleep(30);
		expect(ends).toEqual(['errors']);
		expect(events.indexOf('end:errors')).toBeGreaterThan(
			events.indexOf('broken-resolved'),
		);
		await client.dispose();
	});

	test('a deferred fragment that resolves ends ok, after the last chunk', async () => {
		const { client, ends } = serve();
		await finished(client, '{ user { name ... @defer { slow } } }');
		await Bun.sleep(30);
		expect(ends).toEqual(['ok']);
		expect(events.indexOf('end:ok')).toBeGreaterThan(
			events.indexOf('slow-resolved'),
		);
		await client.dispose();
	});

	test('a @stream list that completes ends once, after hasNext false', async () => {
		const { client, ends } = serve();
		await finished(client, '{ letters @stream(initialCount: 1) }');
		await Bun.sleep(30);
		expect(ends).toEqual(['ok']);
		expect(events.indexOf('end:ok')).toBeGreaterThan(
			events.indexOf('items-done'),
		);
		await client.dispose();
	});

	test('a client that leaves mid-stream ends the operation once', async () => {
		const { client, ends } = serve();
		const stopStream = client.subscribe(
			{ query: '{ letters @stream(initialCount: 1) }' },
			{ next: () => {}, error: () => {}, complete: () => {} },
		);
		await Bun.sleep(50);
		expect(ends).toEqual([]);
		stopStream();
		await Bun.sleep(150);
		expect(ends).toHaveLength(1);
		expect(events).not.toContain('items-done');
		await client.dispose();
		await Bun.sleep(30);
		expect(ends).toHaveLength(1);
	});

	test('a client that leaves during a hung deferred chunk ends it promptly, once', async () => {
		const { client, ends } = serve();
		const stopStream = client.subscribe(
			{ query: '{ user { name ... @defer { hang } } }' },
			{ next: () => {}, error: () => {}, complete: () => {} },
		);
		await Bun.sleep(50);
		expect(ends).toEqual([]);
		stopStream();
		await Bun.sleep(100);
		expect(ends).toEqual(['ok']);
		await client.dispose();
		await Bun.sleep(30);
		expect(ends).toEqual(['ok']);
	});

	test('an error chunk, then the client leaves: errors, once', async () => {
		const { client, ends } = serve();
		let stopStream = () => {};
		await new Promise<void>((resolve) => {
			stopStream = client.subscribe(
				{
					query: '{ user { name ... @defer { broken } ... @defer { hang } } }',
				},
				{
					next: (result) => {
						if (JSON.stringify(result).includes('errors')) resolve();
					},
					error: () => resolve(),
					complete: () => resolve(),
				},
			);
		});
		expect(ends).toEqual([]);
		stopStream();
		await Bun.sleep(100);
		expect(ends).toEqual(['errors']);
		await client.dispose();
	});

	test('the legacy format ends the same way', async () => {
		const { client, ends } = serve({ incremental: { format: 'legacy' } });
		await finished(client, '{ user { name ... @defer { broken } } }');
		await Bun.sleep(30);
		expect(ends).toEqual(['errors']);
		await client.dispose();
	});

	test('subsequentResults that rejects ends with errors', async () => {
		const failing = definePlugin({
			name: 'failing-incremental',
			onExecute: ({ executeFn, setExecuteFn }) => {
				setExecuteFn(async (args) => {
					const result = await executeFn(args);
					if (
						typeof result !== 'object' ||
						result === null ||
						!('initialResult' in result)
					)
						return result;
					const source = result.subsequentResults;
					return {
						...result,
						subsequentResults: Object.assign(Object.create(source), {
							next: () => Promise.reject(new Error('source failed')),
						}),
					} as never;
				});
			},
		});
		const { client, ends } = serve({ plugins: [failing] });
		await finished(client, '{ user { name ... @defer { slow } } }');
		await Bun.sleep(30);
		expect(ends).toEqual(['errors']);
		await client.dispose();
	});

	test('a client that leaves while a streamed item is pending releases its source at once', async () => {
		const { client, ends } = serve();
		const stopStream = client.subscribe(
			{ query: '{ stuck @stream(initialCount: 1) }' },
			{ next: () => {}, error: () => {}, complete: () => {} },
		);
		await Bun.sleep(50);
		expect(events).not.toContain('stuck-returned');
		stopStream();
		await Bun.sleep(100);
		expect(events).toContain('stuck-returned');
		expect(ends).toEqual(['ok']);
		await client.dispose();
	});
});
