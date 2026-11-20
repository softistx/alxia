/** The options of the Yoga endpoint that no longer exist, refused with the fix. */
export interface RemovedOptions {
	/** Removed: unexpected failures go to graxia's `onUnexpected` (`console.error`, off in production); log requests with `@softistx/alxia-logger`. */
	readonly logging?: never;
	/** Removed: graxia generates its own `x-request-id` and never echoes the client's; the app's own id is `@softistx/alxia`'s. */
	readonly requestId?: never;
	/** Removed: mount `@softistx/alxia-cors` on the app before `graphql()`. */
	readonly cors?: never;
	/** Removed with `sameOrigin()`: use `csrf: { sameOrigin: true }` (off by default; the CSRF header check is on). */
	readonly sameOrigin?: never;
}

const FIXES: Readonly<Record<string, string>> = {
	logging:
		"`logging` was Yoga's. Unexpected failures go to graxia's `onUnexpected` (console.error by default, off in production); log requests with `@softistx/alxia-logger`",
	requestId:
		"`requestId` was Yoga's. Graxia generates its own `x-request-id` and never echoes the client's; the app's own id is `@softistx/alxia`'s",
	cors: '`cors` is gone. Mount `@softistx/alxia-cors` on the app before `graphql()`',
	sameOrigin:
		'`sameOrigin` is gone. Use `csrf: { sameOrigin: true }` (off by default; the CSRF header check is on)',
};

/** Throws, where `graphql()` is declared, for an option that was removed. */
export function rejectRemoved(
	options: object,
	caller: 'graphql(app' | 'graphqlExecutor(' = 'graphql(app',
): void {
	for (const name of Object.keys(FIXES)) {
		if (
			name in options &&
			(options as Record<string, unknown>)[name] !== undefined
		) {
			const call =
				caller === 'graphql(app'
					? `graphql(app, { ${name} })`
					: `graphqlExecutor({ ${name} })`;
			throw new TypeError(`${call}: ${FIXES[name]}`);
		}
	}
}
