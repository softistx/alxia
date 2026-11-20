// The app that mounts the routes, registered instead of its base: the
// routes' type reads `Register`, which reads the app, which mounts them.
import { alxia } from '@softistx/alxia';
import { todos } from './todos';

export const app = alxia()
	.derive(() => ({ user: { id: 'ada' } }))
	.plugin(todos);

declare module '@softistx/alxia' {
	interface Register {
		context: typeof app;
	}
}
