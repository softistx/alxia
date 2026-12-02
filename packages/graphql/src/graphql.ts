import type { Alxia, BaseContext, Empty, RoutePath } from '@softistx/alxia';
import {
	type ContextInit,
	type ContextOf,
	type CoreContext,
	createGraxia,
	type GraxiaOptions,
	type GraxiaPlugin,
} from '@softistx/graxia';
import type { GraphiQLOptions } from '@softistx/graxia-graphiql';
import type { GraphQLSchema } from 'graphql';
import { declareEndpoint } from './endpoint';
import type { DevOfRequest } from './explorer';
import { graphqlHandler } from './handler';
import {
	graxiaOptions,
	type LegacyOptions,
	type RemovedOptions,
} from './options';
import type { SandboxOptions } from './sandbox';
import {
	checkKeepAlive,
	type GraphQLWsOptions,
	type GraphQLWsSocket,
	graphqlSocket,
} from './ws';

/** The parts of a route's context graxia owns, or that mean nothing to a resolver. */
type RouteOnly =
	| 'params'
	| 'query'
	| 'headers'
	| 'cookies'
	| 'body'
	| 'reply'
	| 'redirect';

/**
 * What alxia hands graxia for each request as its `serverContext`: the
 * context its middlewares built with `request`, `url`, `ip` and `set`.
 */
export type ServerContext<Ctx> = Omit<BaseContext & Ctx, RouteOnly>;

/** What an operation over WebSocket adds to its context: the client's `connectionParams`. */
export interface GraphQLWsContext {
	readonly connectionParams?: Readonly<Record<string, unknown>>;
	/** The operation's socket, which a resolver or a plugin closes (`close(4403, 'Forbidden')`); `undefined` over HTTP. */
	readonly socket?: GraphQLWsSocket;
}

/**
 * What a resolver reads as its context: graxia's `signal`, the app's, what
 * the `context` option adds, and over WebSocket the `connectionParams`.
 */
export type GraphQLContext<App, UserContext = Empty> = App extends {
	readonly '~context': infer Ctx;
}
	? CoreContext & ServerContext<Ctx> & GraphQLWsContext & UserContext
	: {
			readonly '~error': 'GraphQLContext needs the type of an app: GraphQLContext<typeof app>';
		};

type Passed =
	| 'path'
	| 'schema'
	| 'context'
	| 'subscriptions'
	| 'plugins'
	| 'limits'
	| 'caches';

export interface GraphQLOptions<
	Ctx,
	Path extends RoutePath,
	SchemaCtx = unknown,
	Made extends object = object,
	Plugins extends readonly GraxiaPlugin<any, any>[] = readonly GraxiaPlugin<
		any,
		any
	>[],
> extends Omit<
			GraxiaOptions<ServerContext<Ctx>, GraphQLSchema, any, Made>,
			Passed
		>,
		LegacyOptions,
		RemovedOptions {
	readonly schema: GraphQLSchema & { readonly '~context'?: SchemaCtx };
	readonly context?: (
		init: ContextInit<ServerContext<Ctx>>,
	) => Made | Promise<Made>;
	readonly plugins?: Plugins;
	readonly limits?: GraxiaOptions['limits'];
	readonly caches?: GraxiaOptions['caches'];
	readonly ide?: 'graphiql' | 'apollo-sandbox' | false;
	readonly graphiql?: GraphiQLOptions | false;
	readonly sandbox?: SandboxOptions;
	readonly path?: Path;
	readonly ws?: boolean | GraphQLWsOptions;
	readonly bodyLimit?: number;
}

/**
 * The parameter of a `context` factory that reads the app's `serverContext`,
 * typed from the app: `context: ({ serverContext }: GraphQLContextInit<typeof app>) => …`,
 * with no `['~context']` to write.
 */
export type GraphQLContextInit<App> = App extends {
	readonly '~context': infer Ctx;
}
	? ContextInit<ServerContext<Ctx>>
	: {
			readonly '~error': 'GraphQLContextInit needs the type of an app: GraphQLContextInit<typeof app>';
		};

type ProvidesContext<Provided, Required> = Provided extends Required
	? unknown
	: {
			readonly schema: `the schema's resolvers read a context the app does not build: missing ${Exclude<
				keyof Required,
				keyof Provided
			> &
				string}`;
		};

/**
 * A GraphQL endpoint on `app`, served by `@softistx/graxia`: `GET` and `POST`
 * at `path`, behind every middleware given to `use` on `app` before it.
 */
export function graphql<
	Ctx extends object,
	Prefix extends string,
	SchemaCtx,
	Made extends object = Empty,
	const Path extends RoutePath = '/graphql',
	const Plugins extends readonly GraxiaPlugin<
		any,
		any
	>[] = readonly GraxiaPlugin<any, any>[],
>(
	app: Alxia<Ctx, Prefix>,
	options: GraphQLOptions<Ctx, Path, SchemaCtx, Made, Plugins> &
		ProvidesContext<
			CoreContext & ServerContext<Ctx> & Made & ContextOf<Plugins>,
			SchemaCtx
		>,
): Alxia<Ctx, Prefix> {
	const { path = '/graphql' as Path, ws = false, bodyLimit } = options;
	if (typeof ws === 'object') checkKeepAlive(ws);
	const devs: DevOfRequest = new WeakMap();
	declareEndpoint(app as never, path, bodyLimit, (bodyBytes) => {
		const graxia = createGraxia(
			graxiaOptions(options, {
				devs,
				ws: ws === false ? false : ws === true ? {} : ws,
				bodyLimit: bodyBytes,
			}) as never,
		);
		app.onStop(() => graxia.dispose());
		return {
			handler: graphqlHandler(graxia, devs) as never,
			socket:
				ws === false
					? undefined
					: graphqlSocket(graxia, path, ws === true ? {} : ws),
		};
	});
	return app as never;
}
