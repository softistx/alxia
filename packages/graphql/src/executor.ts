import type { Empty } from '@alxia/core';
import type {
	GraphQLSchemaWithContext,
	YogaInitialContext,
	YogaServerOptions,
} from 'graphql-yoga';
import type { YogaContext } from './handler';
import type { ParseCacheOptions } from './parse-limits';
import { yogaFor } from './yoga';

/** What an in-process call asks for: a GraphQL-over-HTTP request's parameters. */
export interface ExecutorRequest {
	readonly query: string;
	readonly operationName?: string | undefined;
	readonly variables?: Readonly<Record<string, unknown>> | undefined;
}

/** A plain, JSON-shaped error, as the route answers it. */
export interface ExecutorError {
	readonly message: string;
	readonly path?: readonly (string | number)[];
	readonly locations?: readonly { line: number; column: number }[];
	readonly extensions?: Readonly<Record<string, unknown>>;
}

/** The answer: `data` and `errors`, as the endpoint's JSON body. */
export interface ExecutorResult {
	readonly data?: unknown;
	readonly errors?: readonly ExecutorError[];
}

/** Per call: the signal that stops the operation, as a client leaving does. */
export interface ExecutorCall {
	readonly signal?: AbortSignal;
}

/**
 * The options of `graphqlExecutor()`: those of `graphql()` that mean
 * something without a route. Put an HTTP-only plugin (a client-header
 * check, `cache-control`) in the route's list and not here.
 */
export interface GraphQLExecutorOptions<
	ServerCtx extends YogaContext,
	UserCtx extends YogaContext,
	SchemaCtx = unknown,
> extends Omit<
		YogaServerOptions<ServerCtx, UserCtx>,
		| 'graphqlEndpoint'
		| 'cors'
		| 'schema'
		| 'graphiql'
		| 'landingPage'
		| 'parserAndValidationCache'
	> {
	/** The schema, as for `graphql()`. */
	readonly schema: GraphQLSchemaWithContext<SchemaCtx>;
	/** At most this many tokens in a document, 15 000 by default, or `false`. */
	readonly maxTokens?: number | false;
	/** At most this many levels of `{`, `(` and `[`, 1 000 by default, or `false`. */
	readonly maxNesting?: number | false;
	/** The cache of parsed documents, this executor's own. `false` parses every call. */
	readonly parseCache?: false | ParseCacheOptions;
}

/** Runs one operation in process. */
export type GraphQLExecutor<ServerCtx> = (
	request: ExecutorRequest,
	context: ServerCtx,
	call?: ExecutorCall,
) => Promise<ExecutorResult>;

const SUBSCRIPTION_REFUSED: ExecutorResult = {
	errors: [
		{
			message:
				'graphqlExecutor runs queries and mutations, not a subscription.',
			extensions: { code: 'SUBSCRIPTION_NOT_SUPPORTED' },
		},
	],
};

/**
 * Runs a GraphQL operation in the process, through the same Yoga setup as
 * `graphql()` — its plugins, `maxTokens`, `maxNesting`, the parse cache, the
 * masking of errors — with a server context the caller gives, and no HTTP
 * route in between. For a caller that is not a browser: an MCP tool, a job.
 * Queries and mutations only.
 *
 * ```ts
 * const execute = graphqlExecutor({ schema, plugins: [useJanus(...)] });
 * const { data, errors } = await execute(
 *   { query: '{ me { id } }' },
 *   { viewer, services },
 * );
 * ```
 *
 * It does not run `graphql()`'s middlewares: the context is whatever is
 * passed. It keeps its own parse cache, apart from the route's.
 */
export function graphqlExecutor<
	SchemaCtx,
	UserCtx extends YogaContext = Empty,
	ServerCtx = Omit<SchemaCtx, keyof YogaInitialContext>,
>(
	options: GraphQLExecutorOptions<YogaContext, UserCtx, SchemaCtx>,
): GraphQLExecutor<ServerCtx> {
	const yoga = yogaFor<UserCtx>(options, { cors: false, ide: false })(
		'/graphql',
	);
	return async (request, context, call) => {
		const response = await yoga.fetch(
			new Request('http://in-process/graphql', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					accept: 'application/json, text/event-stream',
				},
				body: JSON.stringify({
					query: request.query,
					...(request.operationName !== undefined && {
						operationName: request.operationName,
					}),
					...(request.variables !== undefined && {
						variables: request.variables,
					}),
				}),
				...(call?.signal !== undefined && { signal: call.signal }),
			}),
			context as never,
		);
		if (
			/text\/event-stream|multipart\/mixed/.test(
				response.headers.get('content-type') ?? '',
			)
		) {
			void response.body?.cancel();
			return SUBSCRIPTION_REFUSED;
		}
		const body = (await response.json()) as ExecutorResult;
		return {
			...(body.data !== undefined && { data: body.data }),
			...(body.errors !== undefined && { errors: body.errors }),
		};
	};
}
