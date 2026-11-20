import type { Alxia } from '@softistx/alxia';
import { GraxiaConfigError } from '@softistx/graxia';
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
	// The explicit option first, then the limit the app already holds, both
	// read before anything is declared on the app (a group's app included).
	const bodyBytes = bodyLimit ?? app.bodyLimitInForce ?? DEFAULT_BODY_LIMIT;
	if (!(Number.isInteger(bodyBytes) && bodyBytes > 0)) {
		throw new GraxiaConfigError('limits.bodyBytes must be a positive integer');
	}
	// `Alxia<never, string>` has no typed route methods for a path given at run
	// time; the three used here are the app's own `get`, `post` and `ws`.
	const route = app as unknown as {
		get(path: string, handler: unknown): unknown;
		post(path: string, ...rest: unknown[]): unknown;
		ws(path: string, ...rest: unknown[]): unknown;
	};
	// Built before any route is declared: graxia refuses a bad option here
	// (`shutdownTimeout: -1`), and the app stays as it was.
	const mounted = mount(bodyBytes);
	route.get(path, mounted.handler);
	route.post(path, { bodyLimit: HOST_LIMIT_OFF }, mounted.handler);
	if (mounted.socket !== undefined) {
		route.ws(
			mounted.socket.path,
			mounted.socket.middleware,
			mounted.socket.handlers,
		);
	}
}
