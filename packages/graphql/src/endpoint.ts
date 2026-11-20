import type { Alxia } from '@alxia/core';
import { GraxiaConfigError } from '@graxia/core';
import type { graphqlSocket } from './ws';

/** The body limit of a `POST` when neither the option nor the app gives one: 1 MiB. */
const DEFAULT_BODY_LIMIT = 1_048_576;

/**
 * The limit core's own counter gets on the `POST`: none in practice. graxia
 * counts the body itself (`limits.bodyBytes`) and answers `413 BODY_TOO_LARGE`;
 * a host counter would make a chunked body past it an unreadable `400`.
 */
const HOST_LIMIT_OFF = Number.MAX_SAFE_INTEGER;

/** What `declareEndpoint` asks its caller to build once the body limit is known. */
export interface Mounted {
	readonly handler: (ctx: never) => unknown;
	readonly socket: ReturnType<typeof graphqlSocket> | undefined;
}

/**
 * `GET` and `POST` at `path` on `app`, and the WebSocket when `ws` is on.
 * `mount` receives the bytes graxia's `limits.bodyBytes` must hold: the
 * option, else the `bodyLimit()` the app declared before, else 1 MiB.
 * A bad `bodyLimit` option throws before any route is declared, so the app
 * stays as it was. The limit of an earlier `bodyLimit()` was checked by core.
 */
export function declareEndpoint(
	app: Alxia<never, string>,
	path: string,
	bodyLimit: number | undefined,
	mount: (bodyBytes: number) => Mounted,
): void {
	if (
		bodyLimit !== undefined &&
		!(Number.isInteger(bodyLimit) && bodyLimit > 0)
	) {
		throw new GraxiaConfigError('limits.bodyBytes must be a positive integer');
	}
	const route = app as unknown as {
		get(path: string, handler: unknown): unknown;
		post(path: string, ...rest: unknown[]): unknown;
		ws(path: string, ...rest: unknown[]): unknown;
	};
	let mounted: Mounted | undefined;
	// The GET just declared has the POST's scope, so the limit an earlier
	// `bodyLimit()` gave it is read from it: it is the one graxia enforces.
	route.get(path, function graphql(ctx: never) {
		if (mounted === undefined) throw new Error('GraphQL endpoint not mounted');
		return mounted.handler(ctx);
	});
	const inherited = app.routes.at(-1)?.bodyLimit;
	mounted = mount(bodyLimit ?? inherited ?? DEFAULT_BODY_LIMIT);
	route.post(path, { bodyLimit: HOST_LIMIT_OFF }, mounted.handler);
	if (mounted.socket !== undefined) {
		route.ws(
			mounted.socket.path,
			mounted.socket.middleware,
			mounted.socket.handlers,
		);
	}
}
