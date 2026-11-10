import { GraphQLError, getOperationAST } from 'graphql';
import type { Plugin } from 'graphql-yoga';
import { countSelections } from './count';
import { ipv6Network } from './ipv6-network';
import type { FieldLimit, FieldRateLimitOptions } from './types';

/** The `extensions.code` of an over-limit refusal, unless `code` says otherwise. */
export const DEFAULT_LIMIT_CODE = 'RATE_LIMITED';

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
		const wrapped =
			typeof rule === 'object' &&
			rule !== null &&
			'limit' in rule &&
			typeof rule.limit === 'object';
		const limit = (wrapped ? rule.limit : rule) as FieldLimit | null;
		if (typeof limit?.consume !== 'function') {
			throw new TypeError(
				`fieldRateLimit({ fields: { ${name} } }): a limit has a consume(key, cost) method, or is { limit, single? }`,
			);
		}
		rules.set(name, {
			limit,
			single: wrapped && (rule as { single?: boolean }).single === true,
		});
	}
	return rules;
}

function checked(options: FieldRateLimitOptions): void {
	const { ipv6Prefix } = options;
	if (ipv6Prefix !== undefined) {
		if (!Number.isInteger(ipv6Prefix) || ipv6Prefix < 0 || ipv6Prefix > 128) {
			throw new TypeError(
				`fieldRateLimit: ipv6Prefix must be a whole number from 0 to 128, not ${String(ipv6Prefix)}`,
			);
		}
		if (options.key !== undefined) {
			throw new TypeError(
				'fieldRateLimit: ipv6Prefix applies to the default key, and a key of your own was given. Drop one, or group the address in your key.',
			);
		}
	}
	const { code } = options;
	if (code !== undefined && (typeof code !== 'string' || code === '')) {
		throw new TypeError('fieldRateLimit: code is a non-empty string');
	}
}

/** One refusal, as the answer Yoga sends: the error carries its status and headers. */
function refusal(
	message: string,
	code: string,
	status: number,
	extensions: Record<string, unknown> = {},
	headers?: Record<string, string>,
) {
	return {
		errors: [
			new GraphQLError(message, {
				extensions: {
					code,
					...extensions,
					http: headers === undefined ? { status } : { status, headers },
				},
			}),
		],
	};
}

/**
 * A Yoga plugin that counts every selection of the chosen fields in the
 * operation about to execute (aliases and fragments included) and consumes
 * that cost on each field's limit, keyed by the client. Past a limit the
 * operation does not run: a 429 with `extensions.code` `RATE_LIMITED`
 * (the `code` option; `TOO_MANY_ATTEMPTS` for a sign-in, say) and `retryAfter` (seconds, also the `Retry-After`
 * header). `{ limit, single: true }` refuses the field selected more than
 * once in the document with a 400 `FIELD_SELECTED_ONCE`, a field written the
 * same way twice (same parents, response key and arguments) counting once.
 *
 * The check runs in `onExecute` itself, so a plugin after it that replaces
 * the execute function does not drop it; still, list it first in
 * `graphql({ plugins })`. Fields are charged in the order the document first selects them: units spent
 * on one field before a refusal stay spent, and so do earlier fields when a
 * later one is refused. Subscriptions are not counted. Under `batching` each
 * operation is checked on its own, and a refused one is an error in a 200
 * array, with no `Retry-After` header.
 *
 * ```ts
 * fieldRateLimit({ fields: { signIn: limitFromStore(store, { limit: 5, windowMs: 60_000 }) } })
 * ```
 */
export function fieldRateLimit<Ctx extends object = any>(
	options: FieldRateLimitOptions<Ctx>,
): Plugin {
	const rules = rulesOf(options.fields);
	checked(options);
	const names = new Set(rules.keys());
	const singles = new Set(
		[...rules].filter(([, r]) => r.single).map(([n]) => n),
	);
	const code = options.code ?? DEFAULT_LIMIT_CODE;
	const prefix = options.ipv6Prefix;
	const keyOf =
		options.key ??
		((ctx: Ctx) => {
			const { ip } = ctx as { ip?: string };
			return prefix === undefined || ip === undefined
				? ip
				: ipv6Network(ip, prefix);
		});
	return {
		async onExecute({ args, setResultAndStopExecution }) {
			const operation = getOperationAST(args.document, args.operationName);
			if (!operation) return;
			const counts = countSelections(
				args.document,
				operation.selectionSet,
				names,
				singles,
			);
			if (counts.size === 0) return;
			for (const [name, selected] of counts) {
				if (rules.get(name)?.single && selected.distinct.size > 1) {
					return setResultAndStopExecution(
						refusal(
							`${name} may be selected once per operation`,
							'FIELD_SELECTED_ONCE',
							400,
						),
					);
				}
			}
			const who = await keyOf(args.contextValue as Ctx);
			if (who === undefined) return;
			for (const [name, selected] of counts) {
				const decision = await (rules.get(name) as Rule).limit.consume(
					`${name}:${who}`,
					selected.count,
				);
				if (!decision.allowed) {
					const wait = Math.ceil(decision.retryAfter / 1000);
					const retryAfter = Number.isFinite(wait) ? Math.max(1, wait) : 1;
					return setResultAndStopExecution(
						refusal(
							'Too many attempts, try again later',
							code,
							429,
							{ retryAfter },
							{ 'retry-after': String(retryAfter) },
						),
					);
				}
			}
		},
	};
}
