import { describe, expect, expectTypeOf, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { parse, type TypedQueryDocumentNode } from 'graphql';
import { graphql } from '../graphql';
import { graphqlClient } from './client';

const schema = createSchema()({
	typeDefs: /* GraphQL */ `
		type Query {
			hello(name: String = "world"): String!
		}
	`,
	resolvers: {
		Query: { hello: (_, { name }: { name: string }) => `hello ${name}` },
	},
});

const HELLO = 'query Hello($name: String) { hello(name: $name) }';
const manifest = { 'hash-hello': HELLO, 'id-hello': HELLO };

const open = alxia().plugin((app) => graphql(app, { schema, csrf: false }));
/** Only what is registered runs, by the hash of an Apollo persisted query. */
const registered = alxia().plugin((app) =>
	graphql(app, { schema, trustedDocuments: { manifest, mode: 'strict' } }),
);
/** An app that reads the id from its own extension. */
const byId = alxia().plugin((app) =>
	graphql(app, {
		schema,
		csrf: false,
		trustedDocuments: {
			manifest,
			mode: 'strict',
			extractKey: ({ extensions }) =>
				typeof extensions?.['documentId'] === 'string'
					? extensions['documentId']
					: undefined,
		},
	}),
);

describe('graphqlClient, GET', () => {
	test('a query in the URL, with no body and no content type', async () => {
		const requests: Request[] = [];
		const spy = {
			fetch: (request: Request) => {
				requests.push(request);
				return open.fetch(request);
			},
		};
		const result = await graphqlClient(spy).query('{ hello }', {
			method: 'GET',
		});
		expect(result.data).toEqual({ hello: 'hello world' });
		const [request] = requests;
		expect(request?.method).toBe('GET');
		expect(new URL(request?.url ?? '').searchParams.get('query')).toBe(
			'{ hello }',
		);
		expect(request?.headers.has('content-type')).toBe(false);
	});

	test('variables, operationName and extensions are JSON in the URL', async () => {
		const urls: URL[] = [];
		const spy = {
			fetch: (request: Request) => {
				urls.push(new URL(request.url));
				return open.fetch(request);
			},
		};
		const two = `${HELLO} query Other { hello(name: "x") }`;
		const client = graphqlClient(spy, { method: 'GET' });
		const first = await client.query(two, {
			operationName: 'Hello',
			variables: { name: 'Ada' },
			extensions: { trace: true },
		});
		expect(first.data).toEqual({ hello: 'hello Ada' });
		const params = urls[0]?.searchParams;
		expect(params?.get('variables')).toBe('{"name":"Ada"}');
		expect(params?.get('operationName')).toBe('Hello');
		expect(params?.get('extensions')).toBe('{"trace":true}');
		const other = await client.query(two, { operationName: 'Other' });
		expect(other.data).toEqual({ hello: 'hello x' });
	});

	test('a call picks its method over the client', async () => {
		const client = graphqlClient(open, { method: 'GET' });
		expect((await client.query('{ hello }')).status).toBe(200);
		const post = await client.query('{ hello }', { method: 'POST' });
		expect(post.response.headers.get('content-type')).toContain('json');
		expect(post.data).toEqual({ hello: 'hello world' });
	});
});

describe('graphqlClient, persisted operations', () => {
	test('a hash alone, over POST and over GET', async () => {
		const client = graphqlClient(registered);
		for (const method of ['POST', 'GET'] as const) {
			const result = await client.query<{ hello: string }>({
				persisted: 'hash-hello',
				variables: { name: 'Ada' },
				method,
			});
			expect(result.errors).toBeUndefined();
			expect(result.data).toEqual({ hello: 'hello Ada' });
		}
	});

	test('only the hash is sent: no query in the body, nor in the URL', async () => {
		const seen: string[] = [];
		const spy = {
			fetch: async (request: Request) => {
				const body = await request.clone().text();
				seen.push(`${new URL(request.url).search}|${body}`);
				return registered.fetch(request);
			},
		};
		const client = graphqlClient(spy);
		await client.query({ persisted: 'hash-hello' });
		await client.query({ persisted: 'hash-hello', method: 'GET' });
		const sent = JSON.stringify({
			extensions: { persistedQuery: { version: 1, sha256Hash: 'hash-hello' } },
		});
		expect(seen[0]).toBe(`|${sent}`);
		expect(seen[1]).toStartWith('?extensions=');
		expect(seen[1]).not.toContain('query=');
	});

	test('an id the app reads from its own extension', async () => {
		const result = await graphqlClient(byId).query({
			extensions: { documentId: 'id-hello' },
			variables: { name: 'Grace' },
		});
		expect(result.data).toEqual({ hello: 'hello Grace' });
	});

	test('an unknown hash is the server error, a document is refused', async () => {
		const client = graphqlClient(registered);
		const unknown = await client.query({ persisted: 'nope' });
		expect(unknown.data).toBeUndefined();
		expect(unknown.errors?.[0]?.message).toBe('PersistedQueryNotSupported');
		expect(unknown.errors?.[0]?.extensions?.code).toBe(
			'PERSISTED_QUERY_NOT_SUPPORTED',
		);
		const arbitrary = await client.query('{ hello }');
		expect(arbitrary.errors?.[0]?.message).toBe(
			'Only persisted documents are allowed.',
		);
	});

	test('a document and a hash are both sent', async () => {
		const result = await graphqlClient(open).query(HELLO, {
			persisted: 'whatever',
			variables: { name: 'Ada' },
		});
		expect(result.data).toEqual({ hello: 'hello Ada' });
	});
});

describe('graphqlClient, CSRF', () => {
	test("a GET carries graxia's CSRF header by default, so CSRF stays on", async () => {
		const result = await graphqlClient(registered).query({
			persisted: 'hash-hello',
			method: 'GET',
		});
		expect(result.status).toBe(200);
	});

	test('csrfHeader: false sends none, and the app refuses the GET', async () => {
		const refused = await graphqlClient(registered, {
			csrfHeader: false,
		}).query({ persisted: 'hash-hello', method: 'GET' });
		expect(refused.status).toBe(403);
		expect(refused.errors?.[0]?.extensions?.code).toBe('CSRF_HEADER_REQUIRED');
	});

	test('csrfHeader names the header of an app that lists its own', async () => {
		const own = alxia().plugin((app) =>
			graphql(app, { schema, csrf: { requireHeader: ['x-my-app'] } }),
		);
		const send = (csrfHeader?: string) =>
			graphqlClient(own, csrfHeader ? { csrfHeader } : {}).query('{ hello }', {
				method: 'GET',
			});
		expect((await send()).status).toBe(403);
		expect((await send('x-my-app')).status).toBe(200);
	});

	test('a header the caller sets is kept', async () => {
		const seen: string[] = [];
		const spy = {
			fetch: (request: Request) => {
				seen.push(request.headers.get('x-graphql-csrf') ?? '');
				return registered.fetch(request);
			},
		};
		await graphqlClient(spy, { headers: { 'x-graphql-csrf': 'mine' } }).query({
			persisted: 'hash-hello',
			method: 'GET',
		});
		expect(seen).toEqual(['mine']);
	});

	test('a JSON POST sends no CSRF header', async () => {
		const seen: (string | null)[] = [];
		const spy = {
			fetch: (request: Request) => {
				seen.push(request.headers.get('x-graphql-csrf'));
				return registered.fetch(request);
			},
		};
		await graphqlClient(spy).query({ persisted: 'hash-hello' });
		expect(seen).toEqual([null]);
	});
});

describe('graphqlClient, types', () => {
	test('a typed document types data and variables; a hash alone names TData', async () => {
		const typed = parse(HELLO) as TypedQueryDocumentNode<
			{ hello: string },
			{ name?: string }
		>;
		const client = graphqlClient(open);
		const result = await client.query(typed, {
			variables: { name: 'Ada' },
			method: 'GET',
		});
		expectTypeOf(result.data).toEqualTypeOf<
			{ hello: string } | null | undefined
		>();
		// @ts-expect-error the variables are the document's
		void client.query(typed, { variables: { name: 1 } });

		const alone = await graphqlClient(registered).query<{ hello: string }>({
			persisted: 'hash-hello',
		});
		expectTypeOf(alone.data).toEqualTypeOf<
			{ hello: string } | null | undefined
		>();
		// @ts-expect-error a call with no document names its hash
		void client.query({ variables: {} });
	});
});
