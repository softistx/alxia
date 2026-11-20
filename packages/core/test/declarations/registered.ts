// `Register` augmented, and what reads it, behind exported values whose
// types are inferred: a declaration build must name each one through
// `@softistx/alxia` alone (TS2883 otherwise). This file is in no typecheck of
// the package, whose specs read `Register` unregistered: only the
// declaration build of the installed tarball compiles it, in one program
// with the other fixtures here: they compile with `Register` augmented too,
// so a fixture that needs it unregistered belongs in a package of its own.
import {
	type AppContext,
	alxia,
	defineAppMiddleware,
	defineMiddleware,
	defineRoutes,
} from '@softistx/alxia';

export const base = alxia()
	.decorate({ greeting: 'hello' })
	.derive(() => ({ user: { id: 'ada' } }));

declare module '@softistx/alxia' {
	interface Register {
		context: typeof base;
	}
}

// Reads the registered context with no generic.
export const owner = defineAppMiddleware(({ user }, next) =>
	next({ owner: user.id }),
);

// Reads the base context alone, under a registered `Register` too.
export const stamped = defineMiddleware((_ctx, next) => next({ at: 1 }));

export function todos() {
	return defineRoutes('/todos')
		.use(owner)
		.get('/', ({ greeting, owner, reply }) =>
			reply(200, `${greeting} ${owner}`),
		);
}

export function served() {
	return base.plugin(todos());
}

export function context(ctx: AppContext) {
	return ctx;
}
