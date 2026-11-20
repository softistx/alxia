/** The options of the Yoga endpoint that no longer exist, refused with the fix. */
export interface RemovedOptions {
	/** Removed: unexpected failures go to graxia's `onUnexpected` (`console.error`, off in production); log requests with `@alxia/logger`. */
	readonly logging?: never;
	/** Removed: graxia answers with the request's `x-request-id`; the app's own id is `@alxia/core`'s. */
	readonly requestId?: never;
	/** Removed: mount `@alxia/cors` on the app before `graphql()`. */
	readonly cors?: never;
	/** Removed with `sameOrigin()`: graxia's `csrf` is on by default and checks the origin. */
	readonly sameOrigin?: never;
}

const FIXES: Readonly<Record<string, string>> = {
	logging:
		"`logging` was Yoga's. Unexpected failures go to graxia's `onUnexpected` (console.error by default, off in production); log requests with `@alxia/logger`",
	requestId:
		"`requestId` was Yoga's. Graxia answers with the request's `x-request-id`; the app's own id is `@alxia/core`'s",
	cors: '`cors` is gone. Mount `@alxia/cors` on the app before `graphql()`',
	sameOrigin:
		"`sameOrigin` is gone. Graxia's `csrf` is on by default and checks the origin; tune it with `csrf: { ... }`",
};

/** Throws, where `graphql()` is declared, for an option that was removed. */
export function rejectRemoved(options: object): void {
	for (const name of Object.keys(FIXES)) {
		if (
			name in options &&
			(options as Record<string, unknown>)[name] !== undefined
		) {
			throw new TypeError(`graphql(app, { ${name} }): ${FIXES[name]}`);
		}
	}
}
