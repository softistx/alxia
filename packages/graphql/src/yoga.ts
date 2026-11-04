import { isDev } from '@alxia/core';
import type { YogaServerOptions } from 'graphql-yoga';
import { type YogaContext, yogaServers } from './handler';
import { reportsOperations } from './operation';
import {
	limitsParsing,
	type ParseCacheOptions,
	parseCaches,
	resolveLimits,
} from './parse-limits';

/**
 * The Yoga behind an endpoint, from the options `graphql()` and
 * `graphqlExecutor()` share: the limits, the parse cache, the logging and
 * request id defaults, and `reportsOperations`. One Yoga per path.
 */
export function yogaFor<UserCtx extends YogaContext>(
	yogaOptions: object,
	page: {
		readonly cors: unknown;
		readonly ide?: 'graphiql' | 'apollo-sandbox' | false | undefined;
		readonly graphiql?: unknown | undefined;
	},
) {
	const { maxTokens, maxNesting, parseCache, ...rest } = yogaOptions as Record<
		string,
		any
	> & {
		readonly maxTokens?: number | false;
		readonly maxNesting?: number | false;
		readonly parseCache?: false | ParseCacheOptions;
	};
	const { cors, ide, graphiql } = page;
	const limits = resolveLimits(maxTokens, maxNesting, parseCache, rest);
	const shown = graphiql ?? true;
	return yogaServers<UserCtx>(
		{
			...(rest as YogaServerOptions<YogaContext, UserCtx>),
			...(rest['logging'] === undefined ? { logging: 'warn' } : {}),
			...untrustedRequestId(rest),
			plugins: [
				limitsParsing(limits.tokens, limits.depth),
				...(rest['plugins'] ?? []),
				reportsOperations(),
			],
			cors,
			graphiql: (ide === undefined
				? (_request: Request, context: object) => isDev(context) && shown
				: ide === 'graphiql'
					? shown
					: false) as YogaServerOptions<YogaContext, UserCtx>['graphiql'],
		} as never,
		rest['parserAndValidationCache'] === undefined
			? () => parseCaches(parseCache)
			: undefined,
	);
}

/**
 * Yoga 6 reads the client's `x-request-id`, answers with it and tags its
 * logger with it: log forging. Off by default (the app issues its own id);
 * an app that turns Yoga's id on keeps `trustHeader: false` unless it sets it.
 */
function untrustedRequestId(options: object): object {
	const { requestId } = options as { requestId?: unknown };
	if (requestId === undefined) return { requestId: false };
	if (requestId === true) return { requestId: { trustHeader: false } };
	if (typeof requestId === 'object' && requestId !== null) {
		return { requestId: { trustHeader: false, ...requestId } };
	}
	return {};
}
