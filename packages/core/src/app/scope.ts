/**
 * The chain in force where a route is declared: what `derive`, `decorate`,
 * `use(...middlewares)` and `bodyLimit` add for the routes declared after
 * them, and what each definition carries of it.
 */
import { checkLimit } from '../request/limit';
import type {
	ChainHook,
	RouteDefinition,
	SocketDefinition,
} from './definition';
import { inForce, scopedAt } from './in-force';
import { prefixPath, reach, rebase, type ScopePath } from './scope-path';
import type { RouteSchema } from './types';

/**
 * A hook of the chain in force, and the paths it runs on: all, without
 * one. `enclosed`: a group's or a prefixed plugin's, which runs on the
 * requests no route matches under its path, and on no route declared
 * after it.
 */
interface Scoped {
	readonly hook: ChainHook;
	readonly path?: ScopePath | undefined;
	readonly enclosed?: true;
}

/** The chain a route or socket route declared now runs. */
export type ScopedHooks = Pick<RouteDefinition, 'derive'>;

export class Scope {
	#derive: Scoped[] = [];
	/** The `bodyLimit` of the routes declared next, unless theirs says otherwise. */
	#bodyLimit: number | undefined;
	/**
	 * The last `bodyLimit()` step: the one place a declared `Content-Length`
	 * over the limit is refused, whatever earlier ones stood in `#derive`.
	 */
	#limitHook: ChainHook | undefined;
	/** What `unmatched` built, until a hook is added. */
	#unmatched: ScopedHooks | undefined;
	/** How many hooks of the chain a group's scope took from the app's: the rest are its own. */
	#inherited = 0;

	/**
	 * Adds a `derive` or a middleware for the routes declared next: those
	 * `path` matches, given one.
	 */
	chain(hook: ChainHook, path?: ScopePath): void {
		this.#derive.push({ hook: inForce(hook), path });
		this.#unmatched = undefined;
	}

	/** Sets the `bodyLimit` of the routes declared next. */
	limit(bytes: number): void {
		this.#bodyLimit = checkLimit(bytes, 'bodyLimit()');
		this.#limitHook = limitStep();
		this.#derive.push({ hook: this.#limitHook });
	}

	/** The `bodyLimit` in force for the routes declared next, none when no `bodyLimit()` was declared. */
	get bodyLimitInForce(): number | undefined {
		return this.#bodyLimit;
	}

	/** A group's scope: every hook of this one, which the group adds to apart. */
	copy(): Scope {
		const copy = new Scope();
		copy.#derive = [...this.#derive];
		copy.#bodyLimit = this.#bodyLimit;
		copy.#limitHook = this.#limitHook;
		copy.#inherited = this.#derive.length;
		return copy;
	}

	/** A fork's scope: this one whole, which the fork adds to apart. */
	fork(): Scope {
		const fork = this.copy();
		fork.#inherited = this.#inherited;
		return fork;
	}

	/**
	 * The hooks of a route declared now at `path`, its full path: those in
	 * force that run on it, in the order declared, then its own. `limit`
	 * says where a declared oversize body is refused: at the last
	 * `bodyLimit()` in force (`inherit`), at the head of its own steps when
	 * it has a `bodyLimit` option (`own`), or nowhere (`none`: a socket).
	 */
	hooks(
		path: string,
		own: readonly ChainHook[] = [],
		limit: 'inherit' | 'own' | 'none' = 'inherit',
	): ScopedHooks {
		const held = this.#chainAt(path);
		if (limit === 'inherit') return { derive: [...held, ...own] };
		const kept = held.filter((hook) => hook.kind !== 'limit');
		return {
			derive: [...kept, ...(limit === 'own' ? [limitStep()] : []), ...own],
		};
	}

	/**
	 * What a request no route matches runs: every hook of the chain, in the
	 * order declared — those declared after the last route included — each
	 * middleware given a path when the request is under it; then the 404,
	 * 405 or 426. Built once, until a hook is added.
	 */
	unmatched(): ScopedHooks {
		this.#unmatched ??= {
			derive: this.#derive
				.filter(({ hook }) => hook.kind !== 'limit')
				.map(({ hook, path }) =>
					path === undefined ||
					(hook.kind !== 'middleware' && hook.kind !== 'derive')
						? hook
						: scopedAt(hook, path),
				),
		};
		return this.#unmatched;
	}

	/**
	 * The `bodyLimit` of a route declared now with `schema`: its own,
	 * checked, else the one in force.
	 */
	bodyLimitOf(schema: RouteSchema, label: string): number | undefined {
		return schema.bodyLimit === undefined
			? this.#bodyLimit
			: checkLimit(schema.bodyLimit, label);
	}

	/**
	 * A plugin's route behind this scope, mounted at `path` under `prefix`:
	 * this scope's chain before its own, whose paths move under `prefix`
	 * with it.
	 */
	behind<Definition extends RouteDefinition | SocketDefinition>(
		definition: Definition,
		path: string,
		prefix: string,
	): Definition {
		const own =
			prefix === ''
				? definition.derive
				: definition.derive.map((hook) =>
						'when' in hook && hook.when !== undefined
							? scopedAt(hook, rebase(hook.when, prefix))
							: hook,
					);
		const app = this.#chainAt(path).filter((hook) => hook.kind !== 'limit');
		return { ...definition, path, derive: [...app, ...own] };
	}

	/**
	 * Takes up the hooks of a plugin mounted under `prefix`, its scoped
	 * middlewares' paths under it as its routes are. A plugin without a
	 * prefix of its own gives its chain to the routes declared after it; one
	 * with `own`, its prefix, keeps it to its routes, as a group does: its
	 * hooks run on the requests no route matches under that prefix alone,
	 * and its `bodyLimit()` stays with its routes.
	 */
	absorb(plugin: Scope, prefix: string, own = ''): void {
		const at = own === '' ? undefined : prefixPath(own);
		let limitHook: ChainHook | undefined;
		const taken: Scoped[] = [];
		for (const { hook, path, enclosed } of plugin.#derive) {
			if (hook.kind === 'limit') {
				// A prefixed plugin's limit is its own routes', as a group's is.
				// Else only the plugin's last one stands, at its own position, not
				// enclosed (as its `#bodyLimit` below is not): the routes declared
				// after the plugin check it where the plugin put it.
				if (at !== undefined || hook !== plugin.#limitHook) continue;
				limitHook = limitStep();
				taken.push({ hook: limitHook });
				continue;
			}
			const scoped = path ?? at;
			taken.push({
				hook,
				path: scoped === undefined ? undefined : rebase(scoped, prefix),
				...(enclosed || at !== undefined ? { enclosed: true as const } : {}),
			});
		}
		this.#derive = [...this.#derive, ...taken];
		if (limitHook !== undefined) this.#limitHook = limitHook;
		if (at === undefined) {
			this.#bodyLimit = plugin.#bodyLimit ?? this.#bodyLimit;
		}
		this.#unmatched = undefined;
	}

	/**
	 * Takes up the chain a group at `prefix` added to its copy of this
	 * scope, for the requests no route matches under it: the group's routes
	 * have it, and no route declared after the group does.
	 */
	enclose(group: Scope, prefix: string): void {
		const at = prefixPath(prefix);
		for (const { hook, path } of group.#derive.slice(group.#inherited)) {
			if (hook.kind === 'limit') continue;
			this.#derive.push({ hook, path: path ?? at, enclosed: true });
		}
		this.#unmatched = undefined;
	}

	/**
	 * The chain in force that runs on a route at `path`: a middleware given
	 * a path, if the route always serves requests under it; checked against
	 * each request's path when its parameters or wildcard decide.
	 */
	#chainAt(path: string): ChainHook[] {
		const chain: ChainHook[] = [];
		for (const { hook, path: scoped, enclosed } of this.#derive) {
			if (enclosed) continue;
			if (hook.kind === 'limit') {
				if (hook === this.#limitHook) chain.push(hook);
				continue;
			}
			if (scoped === undefined || hook.kind !== 'middleware') {
				chain.push(hook);
				continue;
			}
			const reached = reach(scoped, path);
			if (reached === 'always') chain.push(hook);
			else if (reached === 'maybe') chain.push(scopedAt(hook, scoped));
		}
		return chain;
	}
}

/** A `bodyLimit` step: refuses a declared `Content-Length` over the route's limit. */
function limitStep(): ChainHook {
	return { kind: 'limit' };
}
