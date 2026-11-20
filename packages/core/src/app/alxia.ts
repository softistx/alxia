import type { RoutePath } from '../types/path';
import { type AllMethod, addAll } from './all';
import type {
	ParserMethod,
	StartHookMethod,
	StopHookMethod,
} from './app-hooks';
import { type AppState, createState } from './app-state';
import type { GroupMethod, UseMethod } from './compose-methods';
import * as hooks from './declare-hooks';
import * as declare from './declare-routes';
import type { RouteDefinition, SocketDefinition } from './definition';
import { forkInto } from './fork';
import { type GroupArgs, group, mountPlugin } from './mount';
import { serve } from './pipeline';
import type { PluginMethod } from './plugin-method';
import type { RouteMethod } from './route-method';
import type { OperationMethod } from './route-operation';
import type {
	BodyLimitMethod,
	DecorateMethod,
	DeriveMethod,
} from './scope-methods';
import { type Serving, startServer, stopServer } from './serving';
import type { ListenMethod, RequestMethod } from './serving-methods';
import type { AlxiaOptions } from './signatures';
import { type SocketData, websocketHandler } from './socket';
import type { SocketMethod } from './socket-method';
import type { FileMethod, PageMethod, StaticMethod } from './static-methods';
import type { Empty, Method } from './types';

/**
 * An app: its routes, and the middlewares they run.
 *
 * Every method returns the app itself, typed with the context it added, so
 * declare it in one chain. A route adds nothing to the app's type: the
 * OpenAPI document is the contract, and a client is generated from it.
 *
 * ```ts
 * const app = alxia()
 *   .get('/users/:id', validate({ params: UserId }), responds({ 200: User, 404: NotFound }),
 *     ({ params, reply }) => { ... });
 * ```
 *
 * A middleware of `use`, a `derive` or a `decorate` applies to the routes
 * declared after it: the order of the chain is the order of the request.
 * A lifecycle hook (`onStart`, `onStop`) and a `parser` apply to the
 * whole app. Each method is typed by an interface of its own —
 * `RouteMethod`, `UseMethod`, `PluginMethod`, … — holding its overloads.
 * Each declares on the app itself: an app built on a shared base builds
 * on `base.fork()`.
 */
export class Alxia<Ctx extends object = Empty, Prefix extends string = ''> {
	/** Never set: carries what a route declared next reads, for `ContextOf`. */
	declare readonly '~context': Ctx;

	/** Its prefix, its runtime, its routes, the chain in force. */
	readonly #state: AppState;
	#serving: Serving | undefined;
	/** The shutdown of the last server `listen` started, once `stop` was called. */
	#stopped: Promise<void> | undefined;
	#websocket: Bun.WebSocketHandler<SocketData> | undefined;

	constructor(options: AlxiaOptions<Prefix> = {}) {
		this.#state = createState(options);
	}

	readonly get = this.#method('GET');
	readonly post = this.#method('POST');
	readonly put = this.#method('PUT');
	readonly patch = this.#method('PATCH');
	readonly delete = this.#method('DELETE');
	readonly options = this.#method('OPTIONS');
	readonly head = this.#method('HEAD');
	/**
	 * A `QUERY` route: a safe, idempotent read whose criteria travel in the
	 * body, validated like a `POST`'s.
	 */
	readonly query = this.#method('QUERY');
	/** Every method at `path` its own routes leave, `HEAD` and `OPTIONS` included: see `all.ts`. */
	readonly all: AllMethod<Ctx, Prefix> = this.#do(addAll);
	readonly route: OperationMethod<Ctx, Prefix> = this.#do(declare.addOperation);
	readonly static: StaticMethod<Ctx, Prefix> = this.#do(declare.addStatic);
	readonly file: FileMethod<Ctx, Prefix> = this.#do(declare.addFile);
	readonly page: PageMethod<Prefix, this> = this.#do(declare.addPageAt);
	readonly ws: SocketMethod<Ctx, Prefix> = this.#do(declare.addSocket);

	readonly decorate: DecorateMethod<Ctx, Prefix> = this.#do(hooks.decorate);
	readonly derive: DeriveMethod<Ctx, Prefix> = this.#do(hooks.derive);
	readonly bodyLimit: BodyLimitMethod<Ctx, Prefix> = this.#do(hooks.bodyLimit);
	readonly onStart: StartHookMethod<this> = this.#do(hooks.onStart);
	readonly onStop: StopHookMethod<this> = this.#do(hooks.onStop);
	readonly parser: ParserMethod<this> = this.#do(hooks.parser);

	readonly group: GroupMethod<Ctx, Prefix> = this.#do(
		(state, ...args: GroupArgs) =>
			group(state, args, (prefix) => {
				const { validateResponses, served } = state.runtime;
				const child = new Alxia({
					prefix,
					validateResponses,
					dev: served.dev === true,
				});
				return [child, child.#state];
			}),
	);
	readonly use: UseMethod<Ctx, Prefix> = this.#do((state, ...args) =>
		hooks.useMiddlewares(state, args, (value) => value instanceof Alxia),
	);
	readonly plugin: PluginMethod<this, Ctx, Prefix> = ((...args: unknown[]) =>
		mountPlugin(this.#state, args, this, (value) =>
			value instanceof Alxia ? value.#state : undefined,
		)) as never;

	/** Every route, in the order declared: what `@softistx/alxia-openapi`'s `matchesSpec` checks against the document. */
	get routes(): readonly RouteDefinition[] {
		return this.#state.routes;
	}

	/**
	 * The `bodyLimit()` in force where the next route is declared (a group's
	 * app sees the one it inherits), or `undefined` when none was declared.
	 * Reads it without declaring a route.
	 */
	get bodyLimitInForce(): number | undefined {
		return this.#state.scope.bodyLimitInForce;
	}

	/** Every socket route, in the order declared. */
	get sockets(): readonly SocketDefinition[] {
		return this.#state.sockets;
	}

	/**
	 * A copy of this app — its routes, its chain in force, its lifecycle
	 * hooks — typed as it is, that shares nothing declared next with it:
	 * how one base builds several apps.
	 *
	 * ```ts
	 * export const app = base.fork().plugin(todos);
	 * const testApp = base.fork().use(fakeSession).plugin(todos);
	 * ```
	 */
	fork(): this {
		const copy = new Alxia(this.#state.options);
		forkInto(this.#state, copy.#state);
		return copy as this;
	}

	/** The server `listen` started, until `stop`. */
	get server(): Bun.Server<unknown> | undefined {
		return this.#serving?.server;
	}

	/**
	 * The app as a fetch handler: what `Bun.serve`, a test, or another
	 * runtime calls. Bound, so `export default { fetch: app.fetch }` works.
	 * Given the server, as `Bun.serve` gives it, it can open a socket.
	 */
	readonly fetch = (
		request: Request,
		server?: Bun.Server<unknown>,
	): Promise<Response> =>
		serve(this.#state.runtime, request, server, undefined);

	/**
	 * The `websocket` handler `Bun.serve` opens this app's sockets with, beside
	 * `fetch`: what `listen` passes, for a server started otherwise.
	 *
	 * ```ts
	 * Bun.serve({ fetch: app.fetch, websocket: app.websocket });
	 * ```
	 */
	get websocket(): Bun.WebSocketHandler<SocketData> {
		const { validateResponses, sockets } = this.#state.runtime;
		this.#websocket ??= websocketHandler(validateResponses, sockets);
		return this.#websocket;
	}

	readonly request: RequestMethod = (path, init) =>
		this.fetch(new Request(new URL(path, 'http://localhost'), init));

	readonly listen: ListenMethod = (options = {}) => {
		const serving = this.#serving;
		if (serving !== undefined && !serving.stopping) {
			throw new Error(
				`listen(): the app already listens on ${serving.server.url.href}; stop() it first`,
			);
		}
		this.#serving = startServer(this.#state.runtime, options, this.websocket);
		this.#stopped = undefined;
		return this.#serving.server;
	};

	/**
	 * Shuts the server `listen` started down, gracefully — what `SIGINT`
	 * and `SIGTERM` run: readiness turns 503, new connections are refused,
	 * open sockets close with 1001, the requests in flight finish within
	 * `shutdownTimeout` — then runs every `onStop` hook. With
	 * `closeActiveConnections`, the requests in flight are not waited for, a
	 * graceful shutdown already running included.
	 * Called again while it runs, or once it ran, it returns the same
	 * promise: the `onStop` hooks run once per `listen`.
	 */
	async stop(closeActiveConnections = false): Promise<void> {
		const serving = this.#serving;
		// Stopped already: its `onStop` hooks ran once, and are not run again.
		if (serving === undefined && this.#stopped !== undefined) {
			return this.#stopped;
		}
		const stopped = stopServer(
			this.#state.runtime,
			serving,
			closeActiveConnections,
		);
		if (serving !== undefined) this.#stopped = stopped;
		await stopped;
		if (this.#serving === serving) this.#serving = undefined;
	}

	/** A route method: its arguments read when it is called, see `RouteMethod`. */
	#method<M extends Method>(method: M): RouteMethod<M, Ctx, Prefix> {
		return this.#do((state, path: string, ...rest: unknown[]) =>
			declare.addRoute(state, method, path, ...rest),
		);
	}

	/**
	 * A method that declares on this app's state, then returns the app. The
	 * `never` is deliberate: its interface types it, whose generic overloads
	 * the implementation does not repeat, so the specs check that they agree.
	 */
	#do<Args extends unknown[]>(
		run: (state: AppState, ...args: Args) => void,
	): never {
		return ((...args: Args) => {
			run(this.#state, ...args);
			return this;
		}) as never;
	}
}

/** A new app. */
export function alxia<const Prefix extends '' | RoutePath = ''>(
	options: AlxiaOptions<Prefix> = {},
): Alxia<Empty, Prefix> {
	return new Alxia(options);
}

export type {
	AlxiaOptions,
	AnyAlxia,
	ContextOf,
	ListenOptions,
	Plugin,
} from './signatures';
