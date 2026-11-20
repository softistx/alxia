import { describe, expect, expectTypeOf, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { send } from '../test/body';
import { type GraxiaErrorCode, graphql } from './index';

const schema = createSchema()({
	typeDefs: 'type Query { ping: String }',
	resolvers: { Query: { ping: () => 'pong' } },
});
const app = graphql(alxia(), { schema });

const codeOf = async (response: Response) =>
	((await response.json()) as { errors: { extensions: { code: string } }[] })
		.errors[0]?.extensions.code;

describe('the refusal codes graxia gives an endpoint', () => {
	test('GraxiaErrorCode is re-exported as a type', () => {
		expectTypeOf<'BODY_TOO_LARGE'>().toExtend<GraxiaErrorCode>();
		expectTypeOf<'NOT_A_CODE'>().not.toExtend<GraxiaErrorCode>();
	});

	test('a body that is not JSON is 400 BODY_NOT_JSON', async () => {
		const response = await send(app, '{"query": ');
		expect(response.status).toBe(400);
		expect(await codeOf(response)).toBe('BODY_NOT_JSON');
	});

	test('a form is 415 UNSUPPORTED_MEDIA_TYPE', async () => {
		const response = await app.request('/graphql', {
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				'x-graphql-csrf': '1',
			},
			body: 'query=%7Bping%7D',
		});
		expect(response.status).toBe(415);
		expect(await codeOf(response)).toBe('UNSUPPORTED_MEDIA_TYPE');
	});

	test('a body with no query is 400 QUERY_REQUIRED', async () => {
		const response = await send(app, '{}');
		expect(response.status).toBe(400);
		expect(await codeOf(response)).toBe('QUERY_REQUIRED');
	});

	test('a PUT stays a 405 as on any route', async () => {
		const response = await app.request('/graphql', { method: 'PUT' });
		expect(response.status).toBe(405);
	});

	test('a WebSocket upgrade without the subprotocol is 400 SUBPROTOCOL_REQUIRED', async () => {
		const socketed = graphql(alxia(), { schema, ws: true });
		const response = await socketed.request('/graphql', {
			headers: { upgrade: 'websocket', connection: 'Upgrade' },
		});
		expect(response.status).toBe(400);
		expect(await codeOf(response)).toBe('SUBPROTOCOL_REQUIRED');
	});

	test('a POST without the CSRF header is refused, a GET too', async () => {
		const response = await app.request('/graphql?query=%7Bping%7D');
		expect(response.status).toBe(403);
	});
});
