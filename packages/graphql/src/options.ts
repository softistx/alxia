/**
 * What `graphql()` and `graphqlExecutor()` share: alxia's options mapped
 * onto `createGraxia`'s, the legacy names (`maxTokens`, `maxNesting`,
 * `parseCache`, `maskedErrors`) kept, and the operation reporter.
 */
import { apolloSandbox, graphiql } from '@graxia/graphiql';
import { reportsOperations } from './operation';
import type { SandboxOptions } from './sandbox';

/** The cache sizes of the parse cache (graxia weighs by entries and ttl, not bytes). */
export interface ParseCacheOptions {
	/** Ignored by graxia, which has no byte budget. Kept for source compatibility. */
	readonly maxBytes?: number;
	readonly max?: number;
	/** Milliseconds. */
	readonly ttl?: number;
}

export interface LegacyOptions {
	/** @deprecated Use `limits: { tokens }`. Works until the next minor. */
	readonly maxTokens?: number | false;
	/** @deprecated Use `limits: { nesting }`. Works until the next minor. */
	readonly maxNesting?: number | false;
	/** @deprecated Use `caches: { parse }`, or `caches: false`. Works until the next minor. */
	readonly parseCache?: false | ParseCacheOptions;
	/** `false` is graxia's `maskErrors: false`. */
	readonly maskedErrors?: boolean;
}

interface Mapped {
	readonly ide?: 'graphiql' | 'apollo-sandbox' | false | undefined;
	readonly graphiql?: object | undefined;
	readonly sandbox?: SandboxOptions | undefined;
}

export function graxiaOptions(
	options: object,
	extra: {
		ws: false | { keepAlive?: number | false | undefined };
		bodyLimit?: number | undefined;
	},
): Record<string, any> {
	const {
		maxTokens,
		maxNesting,
		parseCache,
		maskedErrors,
		ide,
		graphiql: graphiqlOptions,
		sandbox,
		path: _path,
		ws: _ws,
		bodyLimit: _bodyLimit,
		cors: _cors,
		logging: _logging,
		requestId: _requestId,
		plugins = [],
		limits,
		caches,
		...rest
	} = options as Record<string, any> &
		Mapped & {
			maxTokens?: number | false;
			maxNesting?: number | false;
			parseCache?: false | ParseCacheOptions;
		};
	const explorer =
		ide === 'apollo-sandbox'
			? [
					apolloSandbox({
						enabled: true,
						...(sandbox?.title === undefined ? {} : { title: sandbox.title }),
						initialState: {
							...(sandbox?.initialDocument === undefined
								? {}
								: { document: sandbox.initialDocument }),
							...(sandbox?.initialHeaders === undefined
								? {}
								: { headers: sandbox.initialHeaders }),
							...(sandbox?.includeCookies === undefined
								? {}
								: { includeCookies: sandbox.includeCookies }),
						},
					} as never),
				]
			: ide === false
				? []
				: [
						graphiql({
							...(ide === 'graphiql' ? { enabled: true } : {}),
							...(graphiqlOptions ?? {}),
						} as never),
					];
	return {
		...rest,
		path: false,
		schema: (options as any).schema,
		plugins: [...plugins, ...explorer, reportsOperations()],
		limits: {
			...(maxTokens === undefined ? {} : { tokens: maxTokens }),
			...(maxNesting === undefined ? {} : { nesting: maxNesting }),
			...(extra.bodyLimit === undefined ? {} : { bodyBytes: extra.bodyLimit }),
			...limits,
		},
		caches:
			caches ??
			(parseCache === false
				? false
				: parseCache === undefined
					? undefined
					: {
							parse: {
								...(parseCache.max === undefined
									? {}
									: { max: parseCache.max }),
								...(parseCache.ttl === undefined
									? {}
									: { ttlMs: parseCache.ttl }),
							},
						}),
		...(maskedErrors === false ? { maskErrors: false } : {}),
		subscriptions: {
			sse: true,
			ws:
				extra.ws === false
					? false
					: extra.ws.keepAlive === undefined
						? true
						: {
								keepAliveMs:
									extra.ws.keepAlive === false
										? 0
										: Math.ceil(extra.ws.keepAlive),
							},
		},
	};
}
