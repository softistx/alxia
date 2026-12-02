/**
 * GraphQL over WebSocket: the `graphql-transport-ws` protocol is graxia's.
 * alxia owns `Bun.serve`'s websocket handler, so the route's middleware asks
 * `graxia.upgrade` for the socket's data through a stand-in server that only
 * captures it, and each socket's events are handed to `graxia.websocket`.
 * graxia's `maxPayloadBytes` (1 MiB) is applied by `graxia.serve`, which
 * alxia does not use: a message is bounded by Bun's `maxPayloadLength` (16 MiB
 * by default), as the WebSocket guide says.
 */
import type {
	BaseContext,
	NextFunction,
	RoutePath,
	Socket,
} from '@softistx/alxia';
import type { Graxia } from '@softistx/graxia';
import { serverContext } from './handler';

export interface GraphQLWsOptions {
	/** Where a client opens its socket. The endpoint's own path by default. */
	readonly path?: RoutePath;
	/** Milliseconds between pings, or `false` for none. */
	readonly keepAlive?: number | false;
}

const KEY = 'graxiaSocket';
const LINK = 'graphqlSocketLink';

/**
 * The socket of an operation, as its context gives it: what closes the
 * connection from a plugin or a resolver (a revoked session, a disabled user).
 * It does nothing before the socket is open or once it is closed.
 */
export interface GraphQLWsSocket {
	close(code?: number, reason?: string): void;
}

/** Refuses, where `graphql()` is declared, a `keepAlive` that would ping in a loop. */
export function checkKeepAlive(options: GraphQLWsOptions): void {
	const { keepAlive } = options;
	if (keepAlive === undefined || keepAlive === false) return;
	const valid =
		typeof keepAlive === 'number' &&
		Number.isFinite(keepAlive) &&
		keepAlive > 0 &&
		keepAlive <= 2 ** 31 - 1;
	if (!valid) {
		throw new TypeError(
			`graphql(app, { ws: { keepAlive: ${keepAlive} } }): keepAlive is the milliseconds between pings, a positive number up to ${2 ** 31 - 1}, or false for none`,
		);
	}
}

export function graphqlSocket(
	graxia: Graxia<any>,
	endpoint: string,
	options: GraphQLWsOptions,
) {
	async function graphqlWs(ctx: BaseContext, next: NextFunction) {
		let captured: { data: object; headers: HeadersInit } | undefined;
		const standIn = {
			upgrade(
				_request: Request,
				given: { data: object; headers: HeadersInit },
			) {
				captured = given;
				return true;
			},
		};
		let open: Socket<unknown, unknown> | undefined;
		const link: GraphQLWsSocket = {
			close(code, reason) {
				try {
					open?.close(code, reason);
				} catch {
					// already closed
				}
			},
		};
		const host = {
			...serverContext(ctx as never),
			socket: link,
		};
		const refused = await (graxia.upgrade as any)(ctx.request, standIn, host);
		if (refused !== undefined || captured === undefined) return refused;
		for (const [name, value] of new Headers(captured.headers)) {
			ctx.set.headers.set(name, value);
		}
		return next({
			[KEY]: captured.data,
			[LINK]: (socket: Socket<unknown, unknown>) => {
				open = socket;
			},
		} as never);
	}
	type GraphQLSocket = Socket<Record<string, any> & BaseContext, unknown>;
	const handlers = {
		open(socket: GraphQLSocket) {
			Object.assign(socket.raw.data as object, socket.data[KEY]);
			(socket.data[LINK] as (socket: unknown) => void)(socket);
			graxia.websocket.open?.(socket.raw as never);
		},
		async message(socket: GraphQLSocket, message: unknown) {
			await graxia.websocket.message?.(socket.raw as never, message as never);
		},
		async close(socket: GraphQLSocket, code: number, reason: string) {
			await graxia.websocket.close?.(socket.raw as never, code, reason);
		},
		drain(socket: GraphQLSocket) {
			graxia.websocket.drain?.(socket.raw as never);
		},
	};
	return { path: options.path ?? endpoint, middleware: graphqlWs, handlers };
}
