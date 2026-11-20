import type { Empty } from '@alxia/core';
import { createGraxia, type GraxiaOptions } from '@graxia/core';
import type { GraphQLSchema } from 'graphql';
import { getOperationAST, parse } from 'graphql';
import { graxiaOptions, type LegacyOptions } from './options';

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
	/**
	 * An aborted signal, before the call or while it runs, resolves to
	 * `{ errors: [{ extensions: { code: 'OPERATION_ABORTED' } }] }`: it never rejects.
	 */
	readonly signal?: AbortSignal;
}

export interface GraphQLExecutorOptions<SchemaCtx = unknown>
	extends Omit<
			GraxiaOptions<any, GraphQLSchema, any, any>,
			'path' | 'schema' | 'subscriptions' | 'context' | 'plugins'
		>,
		LegacyOptions {
	readonly schema: GraphQLSchema & { readonly '~context'?: SchemaCtx };
	readonly context?: GraxiaOptions['context'];
	readonly plugins?: GraxiaOptions['plugins'];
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

/** A `GraphQLError` as its plain shape; an error that is already plain stays. */
function plain(error: { toJSON?: () => ExecutorError }): ExecutorError {
	return typeof error.toJSON === 'function'
		? error.toJSON()
		: (error as ExecutorError);
}

/** Runs a GraphQL operation in the process, through `graxia.execute`. Queries and mutations only. */
export function graphqlExecutor<
	SchemaCtx,
	ServerCtx = Omit<SchemaCtx, 'signal'>,
>(options: GraphQLExecutorOptions<SchemaCtx>): GraphQLExecutor<ServerCtx> {
	const graxia = createGraxia({
		...graxiaOptions(
			{ ...options, ide: false },
			{ ws: false, caller: 'graphqlExecutor(' },
		),
		csrf: false,
	} as never);
	return async (request, context, call) => {
		try {
			const op = getOperationAST(parse(request.query), request.operationName);
			if (op?.operation === 'subscription') return SUBSCRIPTION_REFUSED;
		} catch {
			// a document that does not parse is answered by graxia
		}
		const body = await (graxia.execute as any)({
			document: request.query,
			...(request.operationName !== undefined && {
				operationName: request.operationName,
			}),
			...(request.variables !== undefined && {
				variables: request.variables,
			}),
			...(call?.signal !== undefined && { signal: call.signal }),
			serverContext: context,
		});
		return {
			...(body.data !== undefined && { data: body.data }),
			...(body.errors !== undefined && {
				errors: body.errors.map(plain),
			}),
		};
	};
}
export type { Empty };
