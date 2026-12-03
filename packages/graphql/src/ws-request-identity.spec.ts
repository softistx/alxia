/**
 * Over a socket the `serverContext.request` of a `context` factory is the
 * request the app's middlewares saw at the upgrade; the factory's own
 * `request` is a per-operation copy. A guard's proof (clavix's
 * `streamViewer`) is therefore read from `serverContext.request`.
 */
import { expect, test } from 'bun:test';
import { alxia, type BaseContext, type NextFunction } from '@softistx/alxia';
import { createSchema } from '@softistx/graxia';
import { createClient } from '../test/ws-client';
import { graphql } from './graphql';

let guarded: Request | undefined;
const guard = ({ request }: BaseContext, next: NextFunction) => {
	guarded = request;
	return next({});
};

test("a socket operation's serverContext.request is the guarded request, its request a copy", async () => {
	const seen: { same?: boolean; copy?: boolean } = {};
	const schema = createSchema()({
		typeDefs: 'type Query { ok: Boolean }',
		resolvers: { Query: { ok: () => true } },
	});
	const app = alxia()
		.use(guard)
		.plugin((a) =>
			graphql(a, {
				schema,
				ws: true,
				context: ({
					request,
					serverContext,
				}: {
					request: Request;
					serverContext: { request: Request };
				}) => {
					seen.same = serverContext.request === guarded;
					seen.copy = request !== guarded;
					return {};
				},
			} as never),
		);
	const server = app.listen({ port: 0, signals: false });
	const url = new URL('/graphql', server.url);
	url.protocol = 'ws:';
	const socket = createClient({
		url: url.href,
		webSocketImpl: WebSocket,
		retryAttempts: 0,
		lazy: true,
	});
	await new Promise<void>((resolve, reject) => {
		socket.subscribe(
			{ query: '{ ok }' },
			{ next: () => {}, error: reject, complete: resolve },
		);
	});
	await socket.dispose();
	await app.stop(true);
	expect(seen).toEqual({ same: true, copy: true });
});
