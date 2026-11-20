// `contextStorage()` with no type argument, typed by the app `Register`
// names. A program of its own: the package's typecheck reads `Register`
// unregistered.

import { alxia, defineRoutes } from '@softistx/alxia';
import { contextStorage } from '@softistx/alxia-context-storage';

const base = alxia().derive(() => ({ user: { id: 'ada' } }));

declare module '@softistx/alxia' {
	interface Register {
		context: typeof base;
	}
}

const requestContext = contextStorage();

export function owner(): string {
	return requestContext.context().user.id;
}

export const app = base.use(requestContext);

// @ts-expect-error: an app that gives no `user` cannot use it
alxia().use(requestContext);

// Typed by a defineRoutes app, it reads that context, and the base gives it.
const routes = defineRoutes().get('/', ({ reply }) => reply(200, 'x'));
export const byRoutes = base.use(contextStorage<typeof routes>());
