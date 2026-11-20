/**
 * A client-sent `x-request-id` is never believed: not echoed, not logged.
 * The engine neither reads it nor logs a line per request.
 */
import { describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { graphql } from './graphql';

const schema = createSchema()({
	typeDefs: /* GraphQL */ 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});

const forged = (app: {
	request: (path: string, init: RequestInit) => unknown;
}) =>
	app.request('/graphql', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			'x-request-id': 'forged',
		},
		body: JSON.stringify({ query: '{ ping }' }),
	}) as Promise<Response>;

describe('x-request-id', () => {
	test('a forged id is not echoed and not logged', async () => {
		const res = await forged(graphql(alxia(), { schema, ide: false }));
		expect(res.status).toBe(200);
		expect(res.headers.get('x-request-id')).not.toBe('forged');
	});

	test('with the default logging, no per-request line reaches the console', async () => {
		const lines: string[] = [];
		const spies = ['log', 'info', 'debug'] as const;
		const saved = spies.map((m) => console[m]);
		for (const m of spies)
			console[m] = (...a: unknown[]) => void lines.push(a.join(' '));
		try {
			const res = await forged(graphql(alxia(), { schema, ide: false }));
			expect(res.headers.get('x-request-id')).not.toBe('forged');
		} finally {
			spies.forEach((m, i) => {
				console[m] = saved[i] as never;
			});
		}
		expect(lines.join('\n')).not.toContain('forged');
		expect(lines.join('\n')).not.toContain('Request processed');
	});
});
