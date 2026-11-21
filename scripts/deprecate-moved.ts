#!/usr/bin/env bun
/**
 * Deprecates the old `@alxia/*` names once their `@softistx/alxia*`
 * replacements are on npm. Run by `publish.yml` after the publish step (the
 * laptop holds no npm token). Idempotent, and it never unpublishes.
 *
 * For each pair: skipped while the new name has no version on npm (npm can
 * take minutes to serve a package just published, so the check is retried,
 * see `waitForPublished`), skipped when every version of the old name already carries the
 * moved message, otherwise `npm deprecate "<old>@*" "moved to <new>"`.
 * `--dry-run` only prints.
 *
 * Fail-safe: only a name under `@alxia/` is ever deprecated, never a
 * `@softistx/*` one, and never a pair whose new name is not live.
 */
import { $ } from 'bun';
import { npmHeaders } from './npm-auth';

/** Old name to new name. */
export const MOVED: readonly (readonly [old: string, next: string])[] = [
	['@alxia/core', '@softistx/alxia'],
	['@alxia/access', '@softistx/alxia-access'],
	['@alxia/cache', '@softistx/alxia-cache'],
	['@alxia/clavix', '@softistx/alxia-clavix'],
	['@alxia/compress', '@softistx/alxia-compress'],
	['@alxia/context-storage', '@softistx/alxia-context-storage'],
	['@alxia/cors', '@softistx/alxia-cors'],
	['@alxia/create', '@softistx/alxia-create'],
	['@alxia/di', '@softistx/alxia-di'],
	['@alxia/env', '@softistx/alxia-env'],
	['@alxia/events', '@softistx/alxia-events'],
	['@alxia/graphql', '@softistx/alxia-graphql'],
	['@alxia/i18n', '@softistx/alxia-i18n'],
	['@alxia/janus', '@softistx/alxia-janus'],
	['@alxia/jwt', '@softistx/alxia-jwt'],
	['@alxia/language', '@softistx/alxia-language'],
	['@alxia/logger', '@softistx/alxia-logger'],
	['@alxia/media', '@softistx/alxia-media'],
	['@alxia/modules', '@softistx/alxia-modules'],
	['@alxia/openapi', '@softistx/alxia-openapi'],
	['@alxia/proxy', '@softistx/alxia-proxy'],
	['@alxia/rate-limit', '@softistx/alxia-rate-limit'],
	['@alxia/react-router', '@softistx/alxia-react-router'],
	['@alxia/records', '@softistx/alxia-records'],
	['@alxia/redis', '@softistx/alxia-redis'],
	['@alxia/secure-headers', '@softistx/alxia-secure-headers'],
	['@alxia/telemetry', '@softistx/alxia-telemetry'],
	['@alxia/tenancy', '@softistx/alxia-tenancy'],
	['@alxia/zod', '@softistx/alxia-zod'],
	// Retired into openapi (0.3.0): one hop to the new name instead of two.
	['@alxia/openapi-routes', '@softistx/alxia-openapi'],
];

/** The only scope this script deprecates. */
const OLD_SCOPE = '@alxia/';

/** True for a name this script may deprecate: an `@alxia/*` one, never a `@softistx/*` one. */
export function isDeprecatable(name: string): boolean {
	return name.startsWith(OLD_SCOPE);
}

export function movedMessage(next: string): string {
	return `moved to ${next}`;
}

export interface Npm {
	/** A published version of the package, or null when it has none. */
	latestVersion(name: string): Promise<string | null>;
	/** The `deprecated` field of every published version (undefined when not deprecated); empty when the package is not on npm. */
	deprecations(name: string): Promise<(string | undefined)[]>;
	deprecate(name: string, message: string): Promise<void>;
}

export type Outcome =
	| { old: string; next: string; action: 'skip-new-not-published' }
	| { old: string; next: string; action: 'skip-old-not-published' }
	| { old: string; next: string; action: 'skip-already-deprecated' }
	| { old: string; next: string; action: 'skip-not-an-alxia-name' }
	| { old: string; next: string; action: 'deprecate'; message: string };

type Pairs = readonly (readonly [old: string, next: string])[];

export async function plan(npm: Npm, pairs: Pairs = MOVED): Promise<Outcome[]> {
	const out: Outcome[] = [];
	for (const [old, next] of pairs) {
		if (!isDeprecatable(old)) {
			out.push({ old, next, action: 'skip-not-an-alxia-name' });
			continue;
		}
		if ((await npm.latestVersion(next)) === null) {
			out.push({ old, next, action: 'skip-new-not-published' });
			continue;
		}
		const versions = await npm.deprecations(old);
		const message = movedMessage(next);
		if (versions.length === 0) {
			out.push({ old, next, action: 'skip-old-not-published' });
		} else if (versions.every((d) => d?.startsWith(message))) {
			out.push({ old, next, action: 'skip-already-deprecated' });
		} else {
			out.push({ old, next, action: 'deprecate', message });
		}
	}
	return out;
}

export async function run(
	npm: Npm,
	dryRun: boolean,
	log: (line: string) => void = console.log,
	pairs: Pairs = MOVED,
): Promise<Outcome[]> {
	const outcomes = await plan(npm, pairs);
	for (const o of outcomes) {
		if (o.action !== 'deprecate') {
			log(`  skipped   ${o.old}: ${o.action}`);
		} else if (dryRun) {
			log(`  dry-run   npm deprecate "${o.old}@*" "${o.message}"`);
		} else {
			await npm.deprecate(o.old, o.message);
			log(`  deprecated ${o.old}@* (${o.message})`);
		}
	}
	return outcomes;
}

export interface Wait {
	/** Pause between two checks of a new name. */
	intervalMs: number;
	/** Total time spent waiting, shared by every pair. 0 checks once. */
	budgetMs: number;
	sleep?: (ms: number) => Promise<void>;
}

/**
 * Wraps `latestVersion` so an absent name is checked again until it shows up or
 * the shared budget is spent (npm lags a minute or so after a publish). The
 * decision in `plan` is untouched, and a name that never shows up still reads
 * as not published, hence skipped.
 */
export function waitForPublished(npm: Npm, wait: Wait): Npm {
	const sleep = wait.sleep ?? ((ms: number) => Bun.sleep(ms));
	let waited = 0;
	return {
		...npm,
		async latestVersion(name) {
			let version = await npm.latestVersion(name);
			while (
				version === null &&
				wait.intervalMs > 0 &&
				waited + wait.intervalMs <= wait.budgetMs
			) {
				await sleep(wait.intervalMs);
				waited += wait.intervalMs;
				version = await npm.latestVersion(name);
			}
			return version;
		},
	};
}

/** Budget from `DEPRECATE_WAIT_SECONDS` (default 300, 0 disables waiting). */
export function waitFromEnv(env: Record<string, string | undefined>): Wait {
	const raw = Number(env.DEPRECATE_WAIT_SECONDS ?? 300);
	const seconds = Number.isFinite(raw) && raw > 0 ? raw : 0;
	return { intervalMs: 15_000, budgetMs: seconds * 1000 };
}

const registry = (name: string) =>
	`https://registry.npmjs.org/${name.replace('/', '%2F')}`;

export const realNpm: Npm = {
	async latestVersion(name) {
		const out = await $`npm view ${name} version`.quiet().nothrow();
		const version = out.stdout.toString().trim();
		return out.exitCode === 0 && version !== '' ? version : null;
	},
	async deprecations(name) {
		const res = await fetch(registry(name), { headers: npmHeaders() });
		if (res.status === 404) return [];
		if (!res.ok) throw new Error(`${name}: npm answered ${res.status}`);
		const doc = (await res.json()) as {
			versions?: Record<string, { deprecated?: string }>;
		};
		return Object.values(doc.versions ?? {}).map((v) => v.deprecated);
	},
	async deprecate(name, message) {
		if (!isDeprecatable(name)) {
			throw new Error(`${name} is not an ${OLD_SCOPE}* name: not deprecated`);
		}
		await $`npm deprecate ${`${name}@*`} ${message}`;
	},
};

if (import.meta.main) {
	try {
		await run(
			waitForPublished(realNpm, waitFromEnv(process.env)),
			process.argv.includes('--dry-run'),
		);
	} catch (error) {
		console.error(`deprecate-moved failed: ${error}`);
		process.exit(1);
	}
}
