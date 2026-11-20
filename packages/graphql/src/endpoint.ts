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
 * A bad limit, the option or an inherited `bodyLimit(0)` (core accepts 0,
 * graxia does not), throws before any route is declared, so the app stays
 * as it was.
 */
export function declareEndpoint(
	app: Alxia<never, string>,
	path: string,
	bodyLimit: number | undefined,
	mount: (bodyBytes: number) => Mounted,
): void {
	// The limit in force where the endpoint is declared is read from a route
	// of a fork, so that nothing is declared on the app before it is checked.
	// A group's app cannot be forked (it shares its parent's chain): its limit
	// is read from the route declared on it, and the check comes after.
	type Probe = {
		get(path: string, handler: unknown): unknown;
		routes: readonly { bodyLimit?: number }[];
	};
	let mounted: Mounted | undefined;
	const handler = function graphql(ctx: never) {
		if (mounted === undefined) throw new Error('GraphQL endpoint not mounted');
		return mounted.handler(ctx);
	};
	let probe: Probe;
	let declared = false;
	try {
		probe = app.fork() as unknown as Probe;
	} catch (error) {
		if (!(error instanceof TypeError)) throw error;
		probe = app as unknown as Probe;
		declared = true;
	}
	probe.get(path, declared ? handler : () => undefined);
	const bodyBytes =
		bodyLimit ?? probe.routes.at(-1)?.bodyLimit ?? DEFAULT_BODY_LIMIT;
	if (!(Number.isInteger(bodyBytes) && bodyBytes > 0)) {
		throw new GraxiaConfigError('limits.bodyBytes must be a positive integer');
	}
	const route = app as unknown as {
		get(path: string, handler: unknown): unknown;
		post(path: string, ...rest: unknown[]): unknown;
		ws(path: string, ...rest: unknown[]): unknown;
	};
	if (!declared) route.get(path, handler);
	mounted = mount(bodyBytes);
	route.post(path, { bodyLimit: HOST_LIMIT_OFF }, mounted.handler);
	if (mounted.socket !== undefined) {
		route.ws(
			mounted.socket.path,
			mounted.socket.middleware,
			mounted.socket.handlers,
		);
	}
}
