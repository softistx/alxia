/**
 * `health()`: the liveness and readiness probes of an app, as a plugin
 * app given to `app.plugin`. Liveness answers while the process is up;
 * readiness runs the dependencies' checks, and answers 503 as soon as the
 * app starts shutting down.
 */

import { Alxia } from '../app/alxia';
import type { RouteDefinition } from '../app/definition';
import { markFactory } from '../app/factory';
import { isDev, shutdownSignal } from '../app/served';
import type { BaseContext, Empty } from '../app/types';
import type { RoutePath } from '../types/path';
import {
	type HealthCheck,
	type ReadinessReport,
	readiness,
	runOne,
} from './checks';

export interface HealthOptions {
	/**
	 * The dependencies readiness checks, by name: each passes when it
	 * returns or resolves, and fails when it throws, rejects, returns
	 * `false` or outlasts `timeout`. None by default: readiness is then
	 * the shutdown's alone.
	 */
	readonly checks?: Readonly<Record<string, HealthCheck>>;
	/** Where liveness answers: `/health` by default. */
	readonly path?: RoutePath;
	/** Where readiness answers: `/ready` by default. */
	readonly readyPath?: RoutePath;
	/**
	 * How the probes answer: `json` by default (`{ status }`), or `text`, the
	 * word `ok` (or `unavailable` for a 503) as `text/plain`, for a probe a
	 * load balancer or a human reads.
	 */
	readonly format?: 'json' | 'text';
	/**
	 * Whether `/ready` is mounted: `true` by default. `false` mounts the
	 * liveness probe alone, which `live` may check.
	 */
	readonly ready?: boolean;
	/**
	 * A check the liveness probe runs, within `timeout`: it answers 503
	 * when it throws, rejects, returns `false` or outlasts `timeout`;
	 * `undefined` or no return value counts as healthy. Run on each probe;
	 * a run still pending is joined, not started again.
	 */
	readonly live?: HealthCheck;
	/** How long each check may take, in milliseconds: 1 000 by default. */
	readonly timeout?: number;
	/**
	 * How long a readiness report is kept, in milliseconds, for every probe
	 * that asks meanwhile: 1 000 by default; `0` runs the checks on each.
	 */
	readonly cache?: number;
	/**
	 * Whether `/ready` names each check, with its status and duration, to
	 * whoever asks: by default, in the serving app's dev alone (`dev/mode.ts`),
	 * so a deployed probe tells an anonymous client `{ status }` and
	 * nothing of what the app depends on. `true` shows them always — for a
	 * `/ready` an orchestrator alone reaches — `false` never.
	 */
	readonly details?: boolean;
}

/** What `GET /health` answers while the process is up. */
export interface LivenessReport {
	readonly status: 'ok';
}

/** What `GET /health` answers when `live` fails: a 503. */
export interface LivenessFailure {
	readonly status: 'down';
}

/** Marks the handlers `health()` declares, for `isHealthRoute`: shared by every copy of core. */
const HEALTH: unique symbol = Symbol.for('alxia.health');

/**
 * The probes of an app, as a plugin: `GET /health`, liveness, answers 200
 * `{ status: 'ok' }` while the process is up; `GET /ready`, readiness,
 * runs every check at once, each within `timeout`, and answers 200, or
 * 503 — with each check's status and duration in dev, or under
 * `details: true` — its report kept for `cache` milliseconds. From the moment the app starts shutting down, readiness
 * answers 503 `{ status: 'shutting_down' }` without running a check.
 * Mount it before any guard, so that a probe needs no credentials:
 *
 * ```ts
 * const app = alxia()
 *   .plugin(health({ checks: { redis: () => redis.ping(), db: () => sql`select 1` } }))
 *   .use(bearer({ jwt }));
 * ```
 */
export function health(options: HealthOptions = {}): Alxia<Empty, ''> {
	const {
		checks = {},
		path = '/health',
		readyPath = '/ready',
		timeout = 1_000,
		cache = 1_000,
		details,
		format = 'json',
		ready: mountReady = true,
		live: liveCheck,
	} = options;
	for (const [name, value] of [
		['timeout', timeout],
		['cache', cache],
	] as const) {
		if (!(Number.isFinite(value) && value >= 0)) {
			throw new TypeError(
				`health(): ${name} must be a number of milliseconds, 0 or more; got ${String(value)}`,
			);
		}
	}
	const report = readiness(checks, timeout, cache);
	const text = format === 'text';
	const live = marked(async ({ reply }: BaseContext) => {
		if (liveCheck !== undefined) {
			const result = await runOne(liveCheck, timeout);
			if (result.status === 'down') {
				return text
					? reply(503, 'unavailable', NO_STORE)
					: reply(503, { status: 'down' } satisfies LivenessFailure, NO_STORE);
			}
		}
		return text
			? reply(200, 'ok', NO_STORE)
			: reply(200, { status: 'ok' } satisfies LivenessReport, NO_STORE);
	});
	const ready = marked(async (ctx: BaseContext) => {
		if (shutdownSignal(ctx).aborted) {
			const closing: ReadinessReport = { status: 'shutting_down', checks: {} };
			return text
				? ctx.reply(503, 'unavailable', NO_STORE)
				: ctx.reply(503, closing, NO_STORE);
		}
		const result = await report();
		const shown = details ?? isDev(ctx);
		const body: ReadinessReport = shown
			? result
			: { status: result.status, checks: {} };
		const status = result.status === 'ok' ? 200 : 503;
		return text
			? ctx.reply(status, status === 200 ? 'ok' : 'unavailable', NO_STORE)
			: ctx.reply(status, body, NO_STORE);
	});
	const app = new Alxia() as unknown as {
		get(path: string, handler: unknown): unknown;
	};
	app.get(path, live);
	if (mountReady) app.get(readyPath, ready);
	return app as unknown as Alxia<Empty, ''>;
}

/**
 * Whether `route` is one of `health()`'s probes, wherever mounted: what
 * `@softistx/alxia-openapi`'s `matchesSpec` reads to leave them out by itself, as
 * no operation of the document describes them.
 *
 * ```ts
 * const documented = app.routes.filter((route) => !isHealthRoute(route));
 * ```
 */
export function isHealthRoute(
	route: Pick<RouteDefinition, 'handler'>,
): boolean {
	return (route.handler as { [HEALTH]?: true })[HEALTH] === true;
}

/** A probe's answer is never cached by a proxy. */
const NO_STORE = { headers: { 'cache-control': 'no-store' } };

function marked<Handler extends object>(handler: Handler): Handler {
	(handler as { [HEALTH]?: true })[HEALTH] = true;
	return handler;
}

markFactory(health, 'plugin');
