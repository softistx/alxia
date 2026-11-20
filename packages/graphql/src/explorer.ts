/** The IDE of `graphql()`: graxia's GraphiQL or Apollo Sandbox plugin, from alxia's `ide` options. */

import type { GraxiaPlugin } from '@graxia/core';
import {
	type ApolloSandboxOptions,
	apolloSandbox,
	type GraphiQLOptions,
	graphiql,
	type SandboxInitialState,
} from '@graxia/graphiql';
import type { SandboxOptions } from './sandbox';

export interface ExplorerOptions {
	readonly ide?: 'graphiql' | 'apollo-sandbox' | false | undefined;
	readonly graphiql?: GraphiQLOptions | false | undefined;
	readonly sandbox?: SandboxOptions | undefined;
}

/** Defined, by key, so an unset option leaves the default of the plugin alone. */
function defined<T extends object>(
	values: { [K in keyof T]?: T[K] | undefined },
): T {
	return Object.fromEntries(
		Object.entries(values).filter(([, value]) => value !== undefined),
	) as T;
}

function sandboxPlugin(
	sandbox: SandboxOptions | undefined,
): GraxiaPlugin<any, any> {
	const options: ApolloSandboxOptions = {
		enabled: true,
		...defined<ApolloSandboxOptions>({ title: sandbox?.title }),
		initialState: defined<SandboxInitialState>({
			document: sandbox?.initialDocument,
			headers: sandbox?.initialHeaders as Record<string, string> | undefined,
			includeCookies: sandbox?.includeCookies,
		}),
	};
	return apolloSandbox(options) as GraxiaPlugin<any, any>;
}

/**
 * The IDE plugins: Sandbox for `ide: 'apollo-sandbox'`, nothing for
 * `ide: false` or `graphiql: false`, GraphiQL otherwise. Until the dev flag
 * lands (#866), GraphiQL is served on `NODE_ENV=development` alone, or
 * everywhere under `ide: 'graphiql'`; graxia's own default serves an unset
 * `NODE_ENV` too. Read at runtime, never inlined by a bundler.
 */
export function explorerPlugins(
	options: ExplorerOptions,
): GraxiaPlugin<any, any>[] {
	const { ide, graphiql: graphiqlOptions, sandbox } = options;
	if (ide === 'apollo-sandbox') return [sandboxPlugin(sandbox)];
	if (ide === false || graphiqlOptions === false) return [];
	return [
		graphiql({
			enabled: ide === 'graphiql' || Bun.env.NODE_ENV === 'development',
			...graphiqlOptions,
		}) as GraxiaPlugin<any, any>,
	];
}
