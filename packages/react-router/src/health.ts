/**
 * `createServer({ health })`: the liveness probe, declared first. It is
 * `@softistx/alxia`'s `health()` mounted alone, in text.
 */
import { type AnyAlxia, health, type MaybePromise } from '@softistx/alxia';

/** `createServer({ health })` in its long form. */
export interface ServerHealth {
	/** Where the probe answers, `GET`: `/health` by default. */
	readonly path?: `/${string}`;
	/**
	 * Called on each probe: the probe answers 503 `unavailable` when it
	 * returns `false`, throws, rejects or outlasts `timeout`; `undefined` or
	 * no return value counts as healthy. The error is not logged.
	 */
	readonly check?: () => MaybePromise<boolean | undefined | void>;
	/** How long `check` may take, in milliseconds: 1 000 by default. */
	readonly timeout?: number;
}

/** Declares the probe on `app`, before anything else. */
export function declareHealth(
	app: AnyAlxia,
	option: `/${string}` | ServerHealth,
): void {
	const { path, check, timeout } =
		typeof option === 'string' ? ({ path: option } as ServerHealth) : option;
	app.plugin(
		health({
			format: 'text',
			ready: false,
			...(path === undefined ? {} : { path }),
			...(check === undefined ? {} : { live: check }),
			...(timeout === undefined ? {} : { timeout }),
		}),
	);
}
