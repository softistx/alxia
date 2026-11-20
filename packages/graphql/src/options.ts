/**
 * What `graphql()` and `graphqlExecutor()` share: alxia's options mapped
 * onto `createGraxia`'s, the legacy names (`maxTokens`, `maxNesting`,
 * `parseCache`, `maskedErrors`) kept, and the operation reporter.
 */
import type { GraxiaOptions } from '@softistx/graxia';
import {
	type DevOfRequest,
	type ExplorerOptions,
	explorerPlugins,
} from './explorer';
import { reportsOperations } from './operation';
import { rejectRemoved } from './removed';

export type { RemovedOptions } from './removed';

/** The cache sizes of the parse cache: graxia's `caches.parse`. */
export interface ParseCacheOptions {
	/** graxia's `caches.parse.maxBytes`: the estimated bytes of sources kept (64 MiB by default). */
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

interface Wiring {
	/** Filled by the endpoint handler; the executor serves no page and gives none. */
	readonly devs?: DevOfRequest | undefined;
	readonly ws: false | { keepAlive?: number | false | undefined };
	readonly bodyLimit?: number | undefined;
	/** Whose name an error carries. */
	readonly caller?: 'graphqlExecutor(' | undefined;
}

type Limits = NonNullable<GraxiaOptions['limits']>;
type Caches = GraxiaOptions['caches'];
type Subscriptions = NonNullable<GraxiaOptions['subscriptions']>;

function limitsOf(
	legacy: {
		readonly maxTokens: number | false | undefined;
		readonly maxNesting: number | false | undefined;
	},
	bodyLimit: number | undefined,
	limits: GraxiaOptions['limits'],
): Limits {
	return {
		...(legacy.maxTokens === undefined ? {} : { tokens: legacy.maxTokens }),
		...(legacy.maxNesting === undefined ? {} : { nesting: legacy.maxNesting }),
		...(bodyLimit === undefined ? {} : { bodyBytes: bodyLimit }),
		...limits,
	};
}

function cachesOf(
	parseCache: LegacyOptions['parseCache'],
	caches: Caches,
): Caches {
	if (caches !== undefined) return caches;
	if (parseCache === undefined || parseCache === false) {
		return parseCache === false ? false : undefined;
	}
	return {
		parse: {
			...(parseCache.maxBytes === undefined
				? {}
				: { maxBytes: parseCache.maxBytes }),
			...(parseCache.max === undefined ? {} : { max: parseCache.max }),
			...(parseCache.ttl === undefined ? {} : { ttlMs: parseCache.ttl }),
		},
	};
}

function subscriptionsOf(ws: Wiring['ws']): Subscriptions {
	if (ws === false) return { sse: true, ws: false };
	const { keepAlive } = ws;
	if (keepAlive === undefined) return { sse: true, ws: true };
	return {
		sse: true,
		ws: { keepAliveMs: keepAlive === false ? 0 : Math.ceil(keepAlive) },
	};
}

/**
 * @softistx/alxia-telemetry spans the operations; graxia's own operation span would
 * double it, so only its step spans (parse, validate, execute) stay, as
 * children of the active host span. The default is merged under a given
 * `telemetry` object, so one that sets only `resolverSpans` keeps it; `false`
 * turns every span off.
 */
function telemetryOf(telemetry: GraxiaOptions['telemetry']) {
	if (telemetry === false) return false;
	return { operationSpans: false, ...telemetry };
}

export function graxiaOptions(options: object, wiring: Wiring): GraxiaOptions {
	rejectRemoved(options, wiring.caller);
	const {
		maxTokens,
		maxNesting,
		parseCache,
		maskedErrors,
		ide,
		graphiql,
		sandbox,
		path: _path,
		ws: _ws,
		bodyLimit: _bodyLimit,
		plugins = [],
		limits,
		caches,
		telemetry,
		...rest
	} = options as GraxiaOptions &
		LegacyOptions &
		ExplorerOptions & {
			path?: unknown;
			ws?: unknown;
			bodyLimit?: unknown;
		};
	return {
		...rest,
		telemetry: telemetryOf(telemetry),
		path: false,
		plugins: [
			...plugins,
			...explorerPlugins(
				{ ide, graphiql, sandbox },
				wiring.devs ?? new WeakMap(),
			),
			reportsOperations(),
		],
		limits: limitsOf({ maxTokens, maxNesting }, wiring.bodyLimit, limits),
		caches: cachesOf(parseCache, caches),
		...(maskedErrors === false ? { maskErrors: false } : {}),
		subscriptions: subscriptionsOf(wiring.ws),
	} as GraxiaOptions;
}
