/**
 * A rate limit that counts the selections of chosen fields. A limit on HTTP
 * requests counts one request, however many times it selects `signIn` under
 * aliases (`a: signIn b: signIn …`): the plugin walks the operation Yoga is
 * about to execute, aliases and fragments expanded, and consumes the cost.
 */
import {
	type DocumentNode,
	type FragmentDefinitionNode,
	GraphQLError,
	getOperationAST,
	type SelectionSetNode,
} from 'graphql';
import type { Plugin } from 'graphql-yoga';

/** What a limit answers: allowed or not, and, when not, the delay until it would be, in milliseconds. */
export interface FieldDecision {
	readonly allowed: boolean;
	readonly retryAfter: number;
}

/**
 * Where selections are counted: anything that consumes `cost` for `key`.
 * `@softistx/redis`'s bound limit fits through `{ consume: (key, cost) =>
 * limit.consume({ ip: key }, cost) }`; a `RateLimitStore`, through
 * `limitFromStore`.
 */
export interface FieldLimit {
	consume(key: string, cost: number): FieldDecision | Promise<FieldDecision>;
}

/** A field's rule: a limit, or a limit with `single`, which refuses the field selected more than once. */
export type FieldRule =
	| FieldLimit
	| { readonly limit: FieldLimit; readonly single?: boolean };

export interface FieldRateLimitOptions<Ctx extends object = any> {
	/** The fields to count, by name (at any depth), each with its limit. */
	readonly fields: Readonly<Record<string, FieldRule>>;
	/**
	 * Who is counted, from the context (`ip`, `request`, the app's own);
	 * `undefined` counts nothing. The client's address (`ctx.ip`) by default.
	 */
	readonly key?: (ctx: Ctx) => string | undefined | Promise<string | undefined>;
}

/** The structural part of `@alxia/rate-limit`'s `RateLimitStore` that `limitFromStore` uses. */
export interface CostlessStore {
	consume(
		key: string,
		policy: { readonly limit: number; readonly windowMs: number },
	):
		| { readonly allowed: boolean; readonly retryAfter: number }
		| Promise<{ readonly allowed: boolean; readonly retryAfter: number }>;
}

/**
 * A `RateLimitStore` as a `FieldLimit`: it counts one hit per call, so a cost
 * of N is N consumes, stopped at the first refusal.
 */
export function limitFromStore(
	store: CostlessStore,
	policy: { readonly limit: number; readonly windowMs: number },
): FieldLimit {
	return {
		async consume(key, cost) {
			for (let i = 0; i < cost; i++) {
				const decision = await store.consume(key, policy);
				if (!decision.allowed) {
					return { allowed: false, retryAfter: decision.retryAfter };
				}
			}
			return { allowed: true, retryAfter: 0 };
		},
	};
}

/**
 * How many times each of `names` is selected by `selections`, fragments
 * expanded. A fragment's count is computed once, so a document whose
 * fragments spread each other many times is counted in linear time.
 */
export function countSelections(
	document: DocumentNode,
	selections: SelectionSetNode,
	names: ReadonlySet<string>,
): Map<string, number> {
	const fragments = new Map<string, FragmentDefinitionNode>();
	for (const definition of document.definitions) {
		if (definition.kind === 'FragmentDefinition') {
			fragments.set(definition.name.value, definition);
		}
	}
	const done = new Map<string, Map<string, number>>();
	const active = new Set<string>();
	const walk = (set: SelectionSetNode): Map<string, number> => {
		const counts = new Map<string, number>();
		const add = (from: Map<string, number>) => {
			for (const [name, n] of from)
				counts.set(name, (counts.get(name) ?? 0) + n);
		};
		for (const selection of set.selections) {
			if (selection.kind === 'Field') {
				if (names.has(selection.name.value)) {
					counts.set(
						selection.name.value,
						(counts.get(selection.name.value) ?? 0) + 1,
					);
				}
				if (selection.selectionSet) add(walk(selection.selectionSet));
			} else if (selection.kind === 'InlineFragment') {
				add(walk(selection.selectionSet));
			} else {
				const name = selection.name.value;
				const fragment = fragments.get(name);
				if (fragment === undefined || active.has(name)) continue;
				let own = done.get(name);
				if (own === undefined) {
					active.add(name);
					own = walk(fragment.selectionSet);
					active.delete(name);
					done.set(name, own);
				}
				add(own);
			}
		}
		return counts;
	};
	return walk(selections);
}

interface Rule {
	readonly limit: FieldLimit;
	readonly single: boolean;
}

function rulesOf(fields: FieldRateLimitOptions['fields']): Map<string, Rule> {
	if (
		typeof fields !== 'object' ||
		fields === null ||
		Object.keys(fields).length === 0
	) {
		throw new TypeError(
			'fieldRateLimit({ fields }): fields maps each field name to count to its limit, and holds at least one',
		);
	}
	const rules = new Map<string, Rule>();
	for (const [name, rule] of Object.entries(fields)) {
		const limit =
			'limit' in rule && typeof rule.limit === 'object' ? rule.limit : rule;
		const single = 'single' in rule && rule.single === true;
		if (typeof (limit as FieldLimit).consume !== 'function') {
			throw new TypeError(
				`fieldRateLimit({ fields: { ${name} } }): a limit has a consume(key, cost) method, or is { limit, single? }`,
			);
		}
		rules.set(name, { limit: limit as FieldLimit, single });
	}
	return rules;
}

/**
 * A Yoga plugin that counts every selection of the chosen fields in the
 * operation about to execute (aliases and fragments included) and consumes
 * that cost on each field's limit, keyed by the client. Past a limit the
 * operation does not run: a 429 `TOO_MANY_ATTEMPTS` with `retryAfter`
 * (seconds, also the `Retry-After` header). `{ limit, single: true }` refuses
 * the field selected more than once with a 400 `FIELD_SELECTED_ONCE`. Place it
 * in `graphql({ plugins })`; subscriptions are not counted.
 *
 * ```ts
 * fieldRateLimit({ fields: { signIn: limitFromStore(store, { limit: 5, windowMs: 60_000 }) } })
 * ```
 */
export function fieldRateLimit<Ctx extends object = any>(
	options: FieldRateLimitOptions<Ctx>,
): Plugin {
	const rules = rulesOf(options.fields);
	const names = new Set(rules.keys());
	const keyOf = options.key ?? ((ctx: Ctx) => (ctx as { ip?: string }).ip);
	return {
		onExecute({ args, executeFn, setExecuteFn }) {
			const operation = getOperationAST(args.document, args.operationName);
			if (!operation) return;
			const counts = countSelections(
				args.document,
				operation.selectionSet,
				names,
			);
			if (counts.size === 0) return;
			setExecuteFn(async (executed) => {
				const refuse = (
					message: string,
					code: string,
					status: number,
					extra = {},
				) => ({
					errors: [
						new GraphQLError(message, {
							extensions: {
								code,
								http: { status, ...extra },
								...(extra as object),
							},
						}),
					],
				});
				for (const [name, count] of counts) {
					if (rules.get(name)?.single && count > 1) {
						return refuse(
							`${name} may be selected once per operation`,
							'FIELD_SELECTED_ONCE',
							400,
						);
					}
				}
				const who = await keyOf(args.contextValue as Ctx);
				if (who === undefined) return executeFn(executed);
				for (const [name, count] of counts) {
					const decision = await (rules.get(name) as Rule).limit.consume(
						`${name}:${who}`,
						count,
					);
					if (!decision.allowed) {
						const retryAfter = Math.max(
							1,
							Math.ceil(decision.retryAfter / 1000),
						);
						return {
							errors: [
								new GraphQLError('Too many attempts, try again later', {
									extensions: {
										code: 'TOO_MANY_ATTEMPTS',
										retryAfter,
										http: {
											status: 429,
											headers: { 'retry-after': String(retryAfter) },
										},
									},
								}),
							],
						};
					}
				}
				return executeFn(executed);
			});
		},
	};
}
