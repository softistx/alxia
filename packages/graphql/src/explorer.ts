/** The IDE of `graphql()`: graxia's GraphiQL or Apollo Sandbox plugin, from alxia's `ide` options. */

import type { GraxiaPlugin } from '@softistx/graxia';
import {
	type ApolloSandboxOptions,
	apolloSandbox,
	type GraphiQLOptions,
	graphiql,
	type SandboxInitialState,
} from '@softistx/graxia-graphiql';
import type { SandboxOptions } from './sandbox';

/**
 * The requests the endpoint handler has seen, with the app's dev flag at the
 * moment of each: what the IDE's `enabled` function reads, since graxia hands
 * it the `Request` alone.
 */
export type DevOfRequest = WeakMap<Request, boolean>;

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
 * `ide: false` or `graphiql: false`, GraphiQL otherwise. By default GraphiQL
 * answers while the serving app is in dev (`alxia({ dev })`, else
 * `NODE_ENV=development`, read per request from `devs`, which the endpoint
 * handler fills), and everywhere under `ide: 'graphiql'`.
 */
export function explorerPlugins(
	options: ExplorerOptions,
	devs: DevOfRequest,
): GraxiaPlugin<any, any>[] {
	const { ide, graphiql: graphiqlOptions, sandbox } = options;
	if (ide === 'apollo-sandbox') return [sandboxPlugin(sandbox)];
	if (ide === false || graphiqlOptions === false) return [];
	return [
		graphiql({
			enabled:
				ide === 'graphiql' ? true : (request) => devs.get(request) === true,
			...graphiqlOptions,
		}) as GraxiaPlugin<any, any>,
	];
}
