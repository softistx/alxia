/**
 * A resolver extends its own request's idle time with `context.timeout`:
 * `/graphql` sits behind a `bodyLimit`, so its `request` is a copy that Bun's
 * `server.timeout` ignores.
 */
import { expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { graphql } from './graphql';

test("a resolver's context.timeout reaches Bun with the original request", async () => {
	const calls: { request: Request; seconds: number }[] = [];
	const server = {
		timeout: (request: Request, seconds: number) =>
			void calls.push({ request, seconds }),
		requestIP: () => null,
	} as unknown as Bun.Server<unknown>;
	const schema = createSchema<{ timeout: (seconds: number) => void }>()({
		typeDefs: /* GraphQL */ `type Query { transcribe: String }`,
		resolvers: {
			Query: {
				transcribe: (_, __, context) => {
					context.timeout(150);
					return 'done';
				},
			},
		},
	});
	const app = graphql(alxia().bodyLimit(4096), { schema });
	const original = new Request('http://localhost/graphql', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ query: '{ transcribe }' }),
	});
	const response = await app.fetch(original, server);
	expect(await response.json()).toEqual({ data: { transcribe: 'done' } });
	expect(calls).toHaveLength(1);
	expect(calls[0]?.request).toBe(original);
	expect(calls[0]?.seconds).toBe(150);
});
