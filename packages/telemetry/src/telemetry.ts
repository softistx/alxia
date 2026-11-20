import {
	defineMiddleware,
	type Empty,
	type Middleware,
	markFactory,
	type Next,
	type RequestContext,
} from '@softistx/alxia';
import {
	continuing,
	createTelemetry,
	type SpanScope,
	type Telemetry,
	type TelemetryOptions,
	withTelemetry,
} from '@softistx/telemetry';
import { defaultName, guarded } from './hooks';
import { traceRequest } from './request';

interface Hooks {
	/**
	 * Whether a request gets a span. Every one does by default: a library
	 * that decides which requests do not matter hides the one that did.
	 */
	readonly traced?: (ctx: RequestContext) => boolean;
	/** The name the span opens with. `"<METHOD> <path>"` by default; renamed `"<METHOD> <route>"` once answered, when a route matched. */
	readonly spanName?: (ctx: RequestContext) => string;
	/** Whether the response says `traceparent` back, so a caller can find the trace. Off by default. */
	readonly traceResponse?: boolean;
	/** Whether the server span records `client.address`, the caller's IP. On by default; `false` keeps the address out of the span, so it never reaches an exporter. */
	readonly clientAddress?: boolean;
}

/**
 * A telemetry built from `service` and `@softistx/telemetry`'s options, and
 * installed; or one handed over as `instance`, adopted and not closed.
 */
export type TelemetryPluginOptions =
	| (Hooks &
			TelemetryOptions & {
				/** The service name: everything groups by it. */
				readonly service: string;
				readonly instance?: undefined;
			})
	| (Hooks & {
			readonly instance: Telemetry;
			readonly service?: undefined;
	  });

/** What the routes after `telemetry()` read. */
export interface TelemetryContext {
	/** The server span around this request; `undefined` when `traced` said no. */
	readonly span: SpanScope | undefined;
	readonly telemetry: Telemetry;
}

/**
 * What `telemetry()` makes: a middleware that gives `span` and
 * `telemetry`, with the telemetry on it, to close on stop.
 */
export type TelemetryMiddleware = Middleware<
	Empty,
	Promise<Next<TelemetryContext>>
> & { telemetry: Telemetry };

/**
 * One server span per request, with `@softistx/telemetry`,
 * as a middleware.
 *
 * Give it to `use` first: the span then holds everything the request
 * runs after it — the middlewares, the handler, what they await, the
 * answer to an error — and every log written with `createLogger` inside
 * it carries its trace id. A request no route matches gets one too. An
 * inbound `traceparent` continues its trace; an unusable one starts a
 * fresh trace. The span is named for the route, `GET /users/:id`, once
 * routing has matched. Only a 5xx marks it an error. A WebSocket upgrade
 * gets a span that ends with its answer, and each operation its socket's
 * plugin reports with core's `startOperation` (`@softistx/alxia-graphql` over `ws`
 * does) a span of its own, a child of the upgrade's, from its start to its
 * end: `subscription OnNote`, an error when answered with errors.
 *
 * A streamed body (a page rendered as it goes, an event stream) keeps the
 * span open until it has been sent: a body that fails midway marks it an
 * error, and a client that leaves midway adds an `http.response.aborted`
 * event. A body of known length, or none, ends the span with the response.
 *
 * Routes declared after it read the span as `span`, and the telemetry as
 * `telemetry`.
 *
 * ```ts
 * const tracing = telemetry({ service: 'checkout', exporters: [otlpExporter({ endpoint })] });
 * const app = alxia().use(tracing).get(...);
 * app.onStop(() => tracing.telemetry.close());
 * ```
 */
export function telemetry(
	options: TelemetryPluginOptions,
): TelemetryMiddleware {
	const instance =
		options.instance ?? createTelemetry(options.service, options).install();
	const traced = guarded(options.traced ?? (() => true), () => true);
	const spanName = guarded(options.spanName ?? defaultName, defaultName);

	const middleware = defineMiddleware(async function telemetry(ctx, next) {
		if (!traced(ctx)) return next({ span: undefined, telemetry: instance });
		// Resolved with the response as soon as there is one; the span itself
		// stays open until a streamed body has been sent, or has stopped.
		const { promise, resolve, reject } =
			Promise.withResolvers<Next<TelemetryContext>>();
		const answer = (response: Response) =>
			resolve(response as Next<TelemetryContext>);
		const tracing = {
			instance,
			traceResponse: options.traceResponse,
			clientAddress: options.clientAddress !== false,
			answer,
		};
		withTelemetry(instance, () =>
			continuing(
				ctx.request.headers.get('traceparent'),
				spanName(ctx),
				{ kind: 'server' },
				(scope) => traceRequest(scope, ctx, next, tracing),
			),
		).then(answer, reject);
		return promise;
	});

	return Object.assign(middleware, { telemetry: instance });
}

markFactory(telemetry);
